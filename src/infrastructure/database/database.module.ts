import * as fs from 'fs';
import * as path from 'path';
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule, TypeOrmModuleOptions } from '@nestjs/typeorm';

export function buildTypeOrmOptions(config: ConfigService): TypeOrmModuleOptions {
  const driver = (config.get<string>('DB_DRIVER') ?? 'sqlite').trim().toLowerCase();
  const nodeEnv = (config.get<string>('NODE_ENV') ?? 'development').trim().toLowerCase();

  if (driver === 'postgres' || driver === 'postgresql') {
    const databaseUrl = config.get<string>('DATABASE_URL');
    if (!databaseUrl || databaseUrl.trim().length === 0) {
      throw new Error('DATABASE_URL environment variable is required when DB_DRIVER=postgres.');
    }

    return {
      type: 'postgres',
      url: databaseUrl,
      autoLoadEntities: true,
      synchronize: config.get<string>('DB_SYNCHRONIZE') === 'true',
    };
  }

  const defaultSqlitePath = nodeEnv === 'test' ? ':memory:' : './data/hexablock.sqlite';
  const sqlitePath = (config.get<string>('SQLITE_PATH') ?? defaultSqlitePath).trim();

  if (sqlitePath !== ':memory:') {
    const dir = path.dirname(path.resolve(sqlitePath));
    fs.mkdirSync(dir, { recursive: true });
  }

  return {
    type: 'sqlite',
    database: sqlitePath,
    autoLoadEntities: true,
    synchronize: true,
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
