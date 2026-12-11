import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule, TypeOrmModuleOptions } from '@nestjs/typeorm';
import { MIGRATIONS } from './migrations';

export function buildTypeOrmOptions(config: ConfigService): TypeOrmModuleOptions {
  const databaseUrl = config.get<string>('DATABASE_URL');
  if (!databaseUrl || databaseUrl.trim().length === 0) {
    throw new Error('DATABASE_URL environment variable is required (PostgreSQL 16).');
  }

  const dbSsl = config.get<string>('DB_SSL');
  const useSsl = dbSsl !== undefined && dbSsl.trim().toLowerCase() === 'true';

  return {
    type: 'postgres',
    url: databaseUrl,
    autoLoadEntities: true,
    synchronize: false,
    migrations: [...MIGRATIONS],
    migrationsTableName: 'migrations',
    migrationsRun: config.get<string>('DB_MIGRATIONS_RUN') !== 'false',
    ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
  };
}

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => buildTypeOrmOptions(config),
    }),
  ],
})
export class DatabaseModule {}
