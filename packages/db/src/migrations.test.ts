import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { describe, expect, it } from 'vitest';

const migrationsFolder = './migrations';

type Journal = { entries: { idx: number; tag: string }[] };

/** A copy of the committed migrations that stops at `lastIdx`. */
const migrationsUpTo = (lastIdx: number): string => {
  const journal = JSON.parse(
    readFileSync(path.join(migrationsFolder, 'meta/_journal.json'), 'utf8'),
  ) as Journal;
  const entries = journal.entries.filter((e) => e.idx <= lastIdx);
  const dir = mkdtempSync(path.join(tmpdir(), 'gymos-migrations-'));
  mkdirSync(path.join(dir, 'meta'));
  writeFileSync(path.join(dir, 'meta/_journal.json'), JSON.stringify({ ...journal, entries }));
  for (const { tag } of entries) {
    copyFileSync(path.join(migrationsFolder, `${tag}.sql`), path.join(dir, `${tag}.sql`));
  }
  return dir;
};

const ORG = '00000000-0000-7000-8000-000000000001';
const OUTLET = '00000000-0000-7000-8000-000000000002';
const USER = '00000000-0000-7000-8000-000000000003';
const CLIENT = '00000000-0000-7000-8000-000000000004';
const V1 = '00000000-0000-7000-8000-000000000005';
const V2 = '00000000-0000-7000-8000-000000000006';

describe('migration 0020 (vitals.replaces_id)', () => {
  it('applies to a database that already holds vitals rows and leaves them as they were', async () => {
    const client = new PGlite();
    const pglite = drizzle(client);
    const upTo19 = migrationsUpTo(19);
    await migrate(pglite, { migrationsFolder: upTo19 });
    rmSync(upTo19, { recursive: true });
    await client.exec(`
      insert into organizations (id, name) values ('${ORG}', 'Org');
      insert into outlets (id, org_id, name, timezone) values ('${OUTLET}', '${ORG}', 'Outlet', 'UTC');
      insert into users (id, name) values ('${USER}', 'Coach');
      insert into clients (id, outlet_id, name, sex) values ('${CLIENT}', '${OUTLET}', 'Client', 'F');
      insert into vitals (id, client_id, outlet_id, recorded_at, recorded_by, weight_kg) values
        ('${V1}', '${CLIENT}', '${OUTLET}', '2026-11-01T12:00:00Z', '${USER}', 80),
        ('${V2}', '${CLIENT}', '${OUTLET}', '2026-11-08T12:00:00Z', '${USER}', 79.5);
    `);

    await migrate(pglite, { migrationsFolder });

    const { rows } = await client.query(
      'select id, weight_kg::float as kg, replaces_id from vitals order by recorded_at',
    );
    expect(rows).toEqual([
      { id: V1, kg: 80, replaces_id: null },
      { id: V2, kg: 79.5, replaces_id: null },
    ]);
    // The new column takes a replacement, once per row.
    const replace = (id: string) =>
      client.query(
        `insert into vitals (id, client_id, outlet_id, recorded_at, recorded_by, weight_kg, replaces_id)
         values ($1, $2, $3, '2026-11-08T12:00:00Z', $4, 79, $5)`,
        [id, CLIENT, OUTLET, USER, V2],
      );
    await replace('00000000-0000-7000-8000-000000000007');
    await expect(replace('00000000-0000-7000-8000-000000000008')).rejects.toMatchObject({
      code: '23505',
    });
  });

  it('applies to a fresh database', async () => {
    const client = new PGlite();
    await migrate(drizzle(client), { migrationsFolder });
    const { rows } = await client.query(
      `select column_name, is_nullable from information_schema.columns
       where table_name = 'vitals' and column_name = 'replaces_id'`,
    );
    expect(rows).toEqual([{ column_name: 'replaces_id', is_nullable: 'YES' }]);
  });
});
