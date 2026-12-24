import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { DateTime } from 'luxon';
import { beforeAll, describe, expect, it } from 'vitest';
import { schema as s, seed, type Db, type SeedResult } from '@gymos/db';
import { resolvePrincipal } from '../identity';
import { resolveClientScope } from './client-scope';
import { listClients } from './clients';
import { listRoster } from './roster';
import { getTodayQueue } from './today';
import { latestWeightKg, listVitals } from './vitals';

const migrationsFolder = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../db/migrations',
);
const NOW = DateTime.fromISO('2026-12-10T06:00:00Z', { zone: 'utc' });
const FIRST = { weightKg: 90, createdAt: '2026-12-09T08:00:00Z' };
const SECOND = { weightKg: 80, createdAt: '2026-12-09T09:00:00Z' };

let db: Db;
let seeded: SeedResult;

beforeAll(async () => {
  const pglite = drizzle(new PGlite(), { schema: s });
  await migrate(pglite, { migrationsFolder });
  db = pglite as unknown as Db;
  seeded = await seed(db);
}, 60_000);

describe.each([
  { order: 'first, second', rows: [FIRST, SECOND] },
  { order: 'second, first', rows: [SECOND, FIRST] },
])('two weights for the same moment, stored $order', ({ order, rows }) => {
  const name = `Same moment ${order}`;
  let clientId: string;

  beforeAll(async () => {
    const outletId = seeded.outletId;
    const [client] = await db.insert(s.clients).values({ outletId, name, sex: 'F' }).returning();
    if (!client) throw new Error('client insert failed');
    clientId = client.id;
    await db.insert(s.coachAssignments).values({ coachId: seeded.coachId, clientId, outletId });
    const [goal] = await db
      .insert(s.clientGoals)
      .values({
        clientId,
        outletId,
        preset: 'LOSE',
        rate: 'STANDARD',
        startDate: '2026-09-01',
        startWeightKg: 95,
        expectedWeeklyDeltaKg: -0.5,
      })
      .returning();
    if (!goal) throw new Error('goal insert failed');
    await db.insert(s.checkIns).values({
      clientId,
      outletId,
      goalId: goal.id,
      scheduledFor: '2026-12-10',
      status: 'DUE',
    });
    for (const row of rows)
      await db.insert(s.vitals).values({
        ...row,
        clientId,
        outletId,
        recordedBy: seeded.coachUserId,
        recordedAt: '2026-12-08T07:00:00Z',
      });
  });

  const scopeOf = async () => {
    const scope = resolveClientScope(await resolvePrincipal(db, seeded.coachUserId), 'mine');
    if (!scope.ok) throw new Error(scope.error.code);
    return scope.value;
  };

  it('shows the one saved last on the client', async () => {
    expect(await latestWeightKg(db, clientId)).toBe(80);
    expect((await listVitals(db, clientId)).map((row) => row.weightKg)).toEqual([80, 90]);
  });

  it('shows the one saved last in the client lists', async () => {
    const page = await listRoster(db, {
      scope: await scopeOf(),
      query: { q: name, sort: 'name', dir: 'asc' },
      now: NOW,
    });
    if (!page.ok) throw new Error(page.error.code);
    expect(page.value.items.map((row) => row.weightKg)).toEqual([80]);
    const rows = await listClients(db, { q: name, scope: await scopeOf() });
    expect(rows.map((row) => row.latestWeightKg)).toEqual([80]);
  });

  it('shows the one saved last on Today', async () => {
    const queue = await getTodayQueue(db, {
      scope: await scopeOf(),
      coachId: seeded.coachId,
      now: NOW,
    });
    const item = queue.groups.dueToday.find((row) => row.clientId === clientId);
    expect(item?.lastWeight?.kg).toBe(80);
    expect(item?.weights.map((w) => w.kg)).toEqual([90, 80]);
  });
});
