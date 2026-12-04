import { teardownPostgresTestEnvironment } from './postgres-test-env';

export default async function globalTeardown(): Promise<void> {
  await teardownPostgresTestEnvironment();
}
