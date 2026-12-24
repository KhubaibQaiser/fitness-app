import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { createMigrationDb } from '../client';
import { errorForLog } from '../error-log';
import { failedStatement } from './failed-statement';

const url = process.env.DATABASE_URL;
if (!url) {
  console.error('DATABASE_URL is required');
  process.exit(1);
}

const migrationsFolder = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../migrations',
);

const start = async (): Promise<void> => {
  const { sql, close } = createMigrationDb(url);
  try {
    await migrate(drizzle(sql), { migrationsFolder });
    console.log('migrations applied');
  } finally {
    await close();
  }
};

await start().catch((error: unknown) => {
  console.error(
    'Migrations failed',
    failedStatement(error, migrationsFolder) ?? 'outside a migration file',
    errorForLog(error),
  );
  process.exit(1);
});
