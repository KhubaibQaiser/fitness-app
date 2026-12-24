import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { DrizzleQueryError } from 'drizzle-orm';
import { errorChain } from '../error-log';

export type FailedStatement = { migration: string; statement: number };

export const failedStatement = (
  error: unknown,
  migrationsFolder: string,
): FailedStatement | undefined => {
  const failed = errorChain(error).find((inner) => inner instanceof DrizzleQueryError);
  if (failed === undefined) return undefined;
  for (const migration of readdirSync(migrationsFolder).filter((name) => name.endsWith('.sql'))) {
    const statements = readFileSync(path.join(migrationsFolder, migration), 'utf8').split(
      '--> statement-breakpoint',
    );
    const index = statements.indexOf(failed.query);
    if (index !== -1) return { migration, statement: index + 1 };
  }
  return undefined;
};
