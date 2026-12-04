import { Config } from 'jest';
import { ensurePostgresTestEnvironment, isPureInMemoryTestRun } from './postgres-test-env';

export default async function globalSetup(globalConfig: Config): Promise<void> {
  const nonFlagArgs = (globalConfig as { nonFlagArgs?: string[] }).nonFlagArgs ?? [];
  if (isPureInMemoryTestRun(nonFlagArgs)) {
    return;
  }
  await ensurePostgresTestEnvironment();
}
