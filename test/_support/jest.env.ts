import * as fs from 'fs';
import * as path from 'path';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET ??= 'test-only-jwt-secret-key-for-jest-suites-32chars';
process.env.JWT_EXPIRES_IN ??= '24h';
process.env.BCRYPT_ROUNDS ??= '4';
process.env.SEED_ON_BOOT ??= 'false';

if (!process.env.DATABASE_URL) {
  const statePath = path.resolve(__dirname, '../../.tmp-pg-test-state.json');
  if (fs.existsSync(statePath)) {
    try {
      const state = JSON.parse(fs.readFileSync(statePath, 'utf-8')) as { databaseUrl?: string };
      if (state.databaseUrl) {
        process.env.DATABASE_URL = state.databaseUrl;
      }
    } catch {
      // Ignore corrupt temp state; integration suite will surface any missing DATABASE_URL.
    }
  }
}
