import { execFileSync } from 'child_process';
import * as fs from 'fs';
import * as net from 'net';
import * as os from 'os';
import * as path from 'path';
import { Client } from 'pg';

export interface PostgresTestClusterState {
  readonly managedCluster: boolean;
  readonly databaseUrl: string;
  readonly dataDir?: string;
  readonly pgBinDir?: string;
}

export const PG_STATE_FILE = path.resolve(__dirname, '../../.tmp-pg-test-state.json');

const CANDIDATE_PG_BIN_DIRS = [
  process.env.PG_BIN_DIR,
  'C:\\Program Files\\PostgreSQL\\16\\bin',
  'C:\\Program Files\\PostgreSQL\\17\\bin',
  'C:\\Program Files\\PostgreSQL\\15\\bin',
  '/usr/lib/postgresql/16/bin',
  '/opt/homebrew/opt/postgresql@16/bin',
  '/usr/local/opt/postgresql@16/bin',
].filter((entry): entry is string => Boolean(entry && entry.trim().length > 0));

function binaryName(base: string): string {
  return process.platform === 'win32' ? `${base}.exe` : base;
}

export function resolvePgBinary(base: string): { binPath: string; binDir?: string } {
  for (const dir of CANDIDATE_PG_BIN_DIRS) {
    const candidate = path.join(dir, binaryName(base));
    if (fs.existsSync(candidate)) {
      return { binPath: candidate, binDir: dir };
    }
  }
  return { binPath: binaryName(base) };
}

async function isPostgresReachable(connectionString: string, retries = 5): Promise<boolean> {
  for (let attempt = 0; attempt < retries; attempt += 1) {
    const client = new Client({ connectionString });
    try {
      await client.connect();
      await client.query('SELECT 1');
      await client.end();
      return true;
    } catch {
      try {
        await client.end();
      } catch {
        // Ignore cleanup errors on failed connection attempts.
      }
      if (attempt + 1 < retries) {
        await new Promise((resolve) => setTimeout(resolve, 400));
      }
    }
  }
  return false;
}

function allocateFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      if (!address || typeof address === 'string') {
        server.close(() => reject(new Error('Failed to allocate an ephemeral localhost port.')));
        return;
      }
      const { port } = address;
      server.close((err) => {
        if (err) {
          reject(err);
        } else {
          resolve(port);
        }
      });
    });
  });
}

export function isPureInMemoryTestRun(nonFlagArgs: readonly string[]): boolean {
  if (!nonFlagArgs || nonFlagArgs.length === 0) {
    return false;
  }
  return nonFlagArgs.every((arg) => {
    const normalized = arg.replace(/\\/g, '/').toLowerCase();
    return (
      (normalized.includes('test/domain') || normalized.includes('test/application')) &&
      !normalized.includes('integration') &&
      !normalized.includes('contracts')
    );
  });
}

export async function ensurePostgresTestEnvironment(): Promise<PostgresTestClusterState> {
  const existingUrl = process.env.DATABASE_URL?.trim();
  if (existingUrl) {
    const reachable = await isPostgresReachable(existingUrl, 8);
    if (!reachable) {
      throw new Error(
        `Configured DATABASE_URL is unreachable for PostgreSQL 16 test suite: ${existingUrl}`,
      );
    }
    const state: PostgresTestClusterState = {
      managedCluster: false,
      databaseUrl: existingUrl,
    };
    fs.writeFileSync(PG_STATE_FILE, JSON.stringify(state, null, 2), 'utf-8');
    return state;
  }

  const initdb = resolvePgBinary('initdb');
  const pgCtl = resolvePgBinary('pg_ctl');
  const port = await allocateFreePort();
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hexablock-pg16-'));
  const logFile = path.join(dataDir, 'postgres.log');

  try {
    execFileSync(
      initdb.binPath,
      ['-D', dataDir, '-U', 'postgres', '-A', 'trust', '--no-locale', '-E', 'UTF8'],
      { stdio: 'pipe' },
    );

    // Append Windows/Linux-safe TCP-only config to postgresql.conf
    const pgConfPath = path.join(dataDir, 'postgresql.conf');
    fs.appendFileSync(
      pgConfPath,
      `\nlisten_addresses = '127.0.0.1'\nport = ${port}\nfsync = off\nsynchronous_commit = off\nfull_page_writes = off\n`,
      'utf-8',
    );

    execFileSync(pgCtl.binPath, ['-D', dataDir, '-l', logFile, '-w', 'start'], {
      stdio: 'ignore',
    });

    const adminUrl = `postgres://postgres@127.0.0.1:${port}/postgres`;
    const ready = await isPostgresReachable(adminUrl, 10);
    if (!ready) {
      throw new Error(`Ephemeral PostgreSQL 16 did not become ready on 127.0.0.1:${port}`);
    }

    const adminClient = new Client({ connectionString: adminUrl });
    await adminClient.connect();
    await adminClient.query('CREATE DATABASE hexablock_test');
    await adminClient.end();

    const databaseUrl = `postgres://postgres@127.0.0.1:${port}/hexablock_test`;
    process.env.DATABASE_URL = databaseUrl;

    const state: PostgresTestClusterState = {
      managedCluster: true,
      databaseUrl,
      dataDir,
      pgBinDir: pgCtl.binDir,
    };
    fs.writeFileSync(PG_STATE_FILE, JSON.stringify(state, null, 2), 'utf-8');
    return state;
  } catch (error) {
    try {
      execFileSync(pgCtl.binPath, ['-D', dataDir, '-m', 'immediate', 'stop'], { stdio: 'ignore' });
    } catch {
      // Ignore stop error if cluster never started.
    }
    fs.rmSync(dataDir, { recursive: true, force: true });
    throw error;
  }
}

export async function teardownPostgresTestEnvironment(): Promise<void> {
  if (!fs.existsSync(PG_STATE_FILE)) {
    return;
  }

  let state: PostgresTestClusterState | undefined;
  try {
    state = JSON.parse(fs.readFileSync(PG_STATE_FILE, 'utf-8')) as PostgresTestClusterState;
  } catch {
    fs.rmSync(PG_STATE_FILE, { force: true });
    return;
  }

  if (state.managedCluster && state.dataDir && fs.existsSync(state.dataDir)) {
    const pgCtlPath = state.pgBinDir
      ? path.join(state.pgBinDir, binaryName('pg_ctl'))
      : resolvePgBinary('pg_ctl').binPath;
    try {
      execFileSync(pgCtlPath, ['-D', state.dataDir, '-m', 'immediate', '-w', 'stop'], {
        stdio: 'ignore',
      });
    } catch {
      // Ignore shutdown races if already stopped.
    }
    fs.rmSync(state.dataDir, { recursive: true, force: true });
  }

  fs.rmSync(PG_STATE_FILE, { force: true });
}
