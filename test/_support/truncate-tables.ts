import { INestApplication } from '@nestjs/common';
import { DataSource } from 'typeorm';

export async function truncatePublicTables(app: INestApplication): Promise<void> {
  const dataSource = app.get(DataSource);
  const rows = (await dataSource.query(`
    SELECT tablename
    FROM pg_tables
    WHERE schemaname = 'public'
      AND tablename <> 'migrations'
  `)) as Array<{ tablename: string }>;

  if (rows.length === 0) {
    return;
  }

  const quotedNames = rows.map((row) => `"${row.tablename.replace(/"/g, '""')}"`).join(', ');
  await dataSource.query(`TRUNCATE TABLE ${quotedNames} RESTART IDENTITY CASCADE`);
}
