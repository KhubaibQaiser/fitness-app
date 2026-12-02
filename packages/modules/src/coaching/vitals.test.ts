import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { beforeAll, describe, expect, it } from 'vitest';
import { schema as s, seed, type Db, type SeedResult } from '@gymos/db';
import { latestWeightKg, listVitals, recordVitals } from './vitals';

const migrationsFolder = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../db/migrations',
);

let db: Db;
let seeded: SeedResult;

beforeAll(async () => {
  const pglite = drizzle(new PGlite(), { schema: s });
  await migrate(pglite, { migrationsFolder });
  db = pglite as unknown as Db;
  seeded = await seed(db);
});

const principal = () => ({ userId: seeded.coachUserId, outletId: seeded.outletId });

/**
 * A client whose latest reading by time (80 kg) is replaced by an earlier-dated 79 kg row,
 * so only the replaced-row skip keeps 80 kg out.
 */
const clientWithReplacedLatest = async (name: string) => {
  const [client] = await db
    .insert(s.clients)
    .values({ outletId: seeded.outletId, name, sex: 'F' })
    .returning();
  if (!client) throw new Error('client insert failed');
  const replaced = await recordVitals(db, principal(), client.id, {
    weightKg: 80,
    recordedAt: '2026-11-02T12:00:00Z',
  });
  await recordVitals(
    db,
    principal(),
    client.id,
    { weightKg: 79, recordedAt: '2026-11-01T12:00:00Z' },
    replaced.id,
  );
  return { clientId: client.id, replaced };
};

describe('replaced vitals rows', () => {
  it('listVitals skips a replaced row', async () => {
    const { clientId } = await clientWithReplacedLatest('List Skips Replaced');
    expect((await listVitals(db, clientId)).map((row) => row.weightKg)).toEqual([79]);
  });

  it('latestWeightKg skips a replaced row', async () => {
    const { clientId } = await clientWithReplacedLatest('Latest Skips Replaced');
    expect(await latestWeightKg(db, clientId)).toBe(79);
  });

  it('lets a row be replaced only once', async () => {
    const { clientId, replaced } = await clientWithReplacedLatest('Replaced Once');
    await expect(
      recordVitals(db, principal(), clientId, { weightKg: 78 }, replaced.id),
    ).rejects.toMatchObject({ cause: { code: '23505', constraint: 'vitals_replaces_id_key' } });
  });
});
