import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { DrizzleQueryError } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { failedStatement } from './failed-statement';

let migrationsFolder: string;

beforeEach(() => {
  migrationsFolder = mkdtempSync(path.join(tmpdir(), 'gymos-failed-statement-'));
});
afterEach(() => rmSync(migrationsFolder, { recursive: true }));

const failureOf = async (...files: string[][]): Promise<unknown> => {
  const tagOf = (idx: number) => `000${idx}_step`;
  const entries = files.map((_, idx) => ({
    idx,
    when: idx + 1,
    tag: tagOf(idx),
    breakpoints: true,
  }));
  mkdirSync(path.join(migrationsFolder, 'meta'));
  writeFileSync(path.join(migrationsFolder, 'meta/_journal.json'), JSON.stringify({ entries }));
  files.forEach((statements, idx) =>
    writeFileSync(
      path.join(migrationsFolder, `${tagOf(idx)}.sql`),
      statements.join('\n--> statement-breakpoint\n'),
    ),
  );
  return migrate(drizzle(new PGlite()), { migrationsFolder }).then(
    () => undefined,
    (error: unknown) => error,
  );
};

const table = [
  'create table people (email text);',
  "insert into people values ('someone@example.com'), ('someone@example.com');",
];

describe('failedStatement', () => {
  it.each([
    ['a typo', 'creat table pets (id int);'],
    ['a missing table', 'alter table pets add column age int;'],
    ['a new required column', 'alter table people add column age int not null;'],
    ['a unique index over equal rows', 'create unique index people_email on people (email);'],
  ])('gives the file and the statement number for %s', async (_label, statement) => {
    const error = await failureOf(table, ['select 1;', statement]);
    expect(failedStatement(error, migrationsFolder)).toEqual({
      migration: '0001_step.sql',
      statement: 2,
    });
  });

  it('gives nothing for an error that is not from a migration file', async () => {
    expect(await failureOf(table)).toBeUndefined();
    const other = new DrizzleQueryError('select $1', ['someone@example.com'], new Error('x'));
    expect(failedStatement(other, migrationsFolder)).toBeUndefined();
    expect(failedStatement(new Error('start'), 'no such folder')).toBeUndefined();
  });
});
