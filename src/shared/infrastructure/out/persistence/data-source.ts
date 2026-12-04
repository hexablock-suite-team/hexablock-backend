import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { MIGRATIONS } from './migrations';

/** TypeORM CLI data source for explicit migrations (`npm run migration:run`, ADR-0006). */
export default new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL,
  migrations: [...MIGRATIONS],
  migrationsTableName: 'migrations',
});
