import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { DateTime } from 'luxon';
import { beforeAll, describe, expect, it } from 'vitest';
import { schema as s, seed, type Db, type SeedResult } from '@gymos/db';
import { resolvePrincipal } from '../identity';
import { resolveClientScope } from './client-scope';
import { listClients } from './clients';
import { listRoster, type RosterStatus } from './roster';

const migrationsFolder = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../db/migrations',
);

let db: Db;
let seeded: SeedResult;

/** An active client of the seeded coach with one DUE check-in on `dueOn`. */
const addDueClient = async (name: string, outletId: string, dueOn: string) => {
  const [client] = await db
    .insert(s.clients)
    .values({ outletId, name, sex: 'F', status: 'active' })
    .returning();
  if (!client) throw new Error('client insert failed');
  await db
    .insert(s.coachAssignments)
    .values({ coachId: seeded.coachId, clientId: client.id, outletId });
  const [goal] = await db
    .insert(s.clientGoals)
    .values({
      clientId: client.id,
      outletId,
      preset: 'LOSE',
      rate: 'STANDARD',
      startDate: '2026-09-01',
      startWeightKg: 80,
      expectedWeeklyDeltaKg: -0.5,
    })
    .returning();
  if (!goal) throw new Error('goal insert failed');
  await db
    .insert(s.checkIns)
    .values({ clientId: client.id, outletId, goalId: goal.id, scheduledFor: dueOn, status: 'DUE' });
  return client.id;
};

/**
 * The client's latest reading by time (80 kg) is replaced by an earlier-dated 79 kg row, so
 * only the replaced-row skip shows 79 kg.
 */
const addReplacedLatestWeight = async (clientId: string) => {
  const reading = { clientId, outletId: seeded.outletId, recordedBy: seeded.coachUserId };
  const [replaced] = await db
    .insert(s.vitals)
    .values({ ...reading, recordedAt: '2026-11-02T12:00:00Z', weightKg: 80 })
    .returning();
  if (!replaced) throw new Error('vitals insert failed');
  await db.insert(s.vitals).values({
    ...reading,
    recordedAt: '2026-11-01T12:00:00Z',
    weightKg: 79,
    replacesId: replaced.id,
  });
};

/** Each matching row's status at the instant `now` (ISO 8601, UTC). */
const statusesAt = async (now: string, q: string): Promise<Record<string, RosterStatus | null>> => {
  const principal = await resolvePrincipal(db, seeded.coachUserId);
  const scope = resolveClientScope(principal, 'mine');
  if (!scope.ok) throw new Error(scope.error.code);
  const page = await listRoster(db, {
    scope: scope.value,
    query: { q, sort: 'name', dir: 'asc' },
    now: DateTime.fromISO(now, { zone: 'utc' }),
  });
  if (!page.ok) throw new Error(page.error.code);
  return Object.fromEntries(page.value.items.map((row) => [row.name, row.status]));
};

const DUE_TODAY: RosterStatus = { code: 'CHECKIN_DUE', needsAttention: false, daysOverdue: null };
const ONE_DAY_OVERDUE: RosterStatus = {
  code: 'CHECKIN_OVERDUE',
  needsAttention: true,
  daysOverdue: 1,
};

beforeAll(async () => {
  const pglite = drizzle(new PGlite(), { schema: s });
  await migrate(pglite, { migrationsFolder });
  db = pglite as unknown as Db;
  seeded = await seed(db);

  // The seeded outlet is Asia/Karachi (UTC+05:00, no DST).
  await addDueClient('Ahead Previous Day', seeded.outletId, '2026-12-09');
  await addDueClient('Ahead Current Day', seeded.outletId, '2026-12-10');
  // A second outlet five hours behind UTC (America/Bogota, no DST).
  const [behind] = await db
    .insert(s.outlets)
    .values({ orgId: seeded.orgId, name: 'Behind Branch', timezone: 'America/Bogota' })
    .returning();
  if (!behind) throw new Error('outlet insert failed');
  await addDueClient('Behind Previous Day', behind.id, '2026-12-08');
  await addDueClient('Behind Current Day', behind.id, '2026-12-09');
});

describe('listRoster status on the outlet calendar day', () => {
  it('just after midnight in an outlet ahead of UTC, its previous day is overdue and its new day due', async () => {
    // 19:30 UTC on the 9th is 00:30 on the 10th in Karachi; UTC is still on the 9th.
    expect(await statusesAt('2026-12-09T19:30:00Z', 'Ahead')).toEqual({
      'Ahead Current Day': DUE_TODAY,
      'Ahead Previous Day': ONE_DAY_OVERDUE,
    });
  });

  it('just before midnight in an outlet behind UTC, its day is due and the day before overdue', async () => {
    // 04:30 UTC on the 10th is 23:30 on the 9th in Bogota; UTC is already on the 10th.
    expect(await statusesAt('2026-12-10T04:30:00Z', 'Behind')).toEqual({
      'Behind Current Day': DUE_TODAY,
      'Behind Previous Day': ONE_DAY_OVERDUE,
    });
  });
});

describe('listRoster status order', () => {
  it('puts the longest overdue first inside the overdue rank, before the name', async () => {
    const principal = await resolvePrincipal(db, seeded.coachUserId);
    const scope = resolveClientScope(principal, 'mine');
    if (!scope.ok) throw new Error(scope.error.code);
    // Noon UTC on the 12th: Karachi is on the 12th, so the 9th is 3 days overdue and the 10th 2.
    const page = await listRoster(db, {
      scope: scope.value,
      query: { q: 'Ahead', sort: 'status', dir: 'asc' },
      now: DateTime.fromISO('2026-12-12T12:00:00Z', { zone: 'utc' }),
    });
    if (!page.ok) throw new Error(page.error.code);
    expect(page.value.items.map((row) => [row.name, row.status?.daysOverdue])).toEqual([
      ['Ahead Previous Day', 3],
      ['Ahead Current Day', 2],
    ]);
  });
});

describe('latest weight with a replaced reading', () => {
  it('listRoster skips a replaced vitals row', async () => {
    const clientId = await addDueClient('Roster Replaced Weight', seeded.outletId, '2026-12-10');
    await addReplacedLatestWeight(clientId);

    const principal = await resolvePrincipal(db, seeded.coachUserId);
    const scope = resolveClientScope(principal, 'mine');
    if (!scope.ok) throw new Error(scope.error.code);
    const page = await listRoster(db, {
      scope: scope.value,
      query: { q: 'Roster Replaced Weight', sort: 'name', dir: 'asc' },
      now: DateTime.fromISO('2026-12-10T06:00:00Z', { zone: 'utc' }),
    });
    if (!page.ok) throw new Error(page.error.code);
    expect(page.value.items.map((row) => row.weightKg)).toEqual([79]);
  });

  it('listClients skips a replaced vitals row', async () => {
    const clientId = await addDueClient('List Replaced Weight', seeded.outletId, '2026-12-10');
    await addReplacedLatestWeight(clientId);

    const scope = resolveClientScope(await resolvePrincipal(db, seeded.coachUserId), 'all');
    if (!scope.ok) throw new Error('scope refused');
    const rows = await listClients(db, { q: 'List Replaced Weight', scope: scope.value });
    expect(rows.map((row) => row.latestWeightKg)).toEqual([79]);
  });
});

describe('listClients for a role that may not read every field', () => {
  it.each([
    ['vitals.read', { latestWeightKg: null, goalPreset: 'LOSE' }],
    ['goal.read', { latestWeightKg: 79, goalPreset: null }],
    [undefined, { latestWeightKg: 79, goalPreset: 'LOSE' }],
  ])('without %s', async (denied, expected) => {
    const name = `Fields Without ${denied}`;
    const clientId = await addDueClient(name, seeded.outletId, '2026-12-10');
    await addReplacedLatestWeight(clientId);
    const scope = resolveClientScope(await resolvePrincipal(db, seeded.coachUserId), 'all');
    if (!scope.ok) throw new Error('scope refused');
    const { allows } = scope.value;
    const rows = await listClients(db, {
      q: name,
      scope: {
        ...scope.value,
        allows: (action, client) => action !== denied && allows(action, client),
      },
    });
    expect(rows).toMatchObject([expected]);
  });
});

describe('listRoster with a status code it does not know', () => {
  it.each(['status', 'name'] as const)(
    'sort=%s: throws instead of ranking or counting it as another status',
    async (sort) => {
      const [client] = await db
        .insert(s.clients)
        .values({ outletId: seeded.outletId, name: 'Mystery Code', sex: 'F', status: 'active' })
        .returning();
      if (!client) throw new Error('client insert failed');
      await db
        .insert(s.coachAssignments)
        .values({ coachId: seeded.coachId, clientId: client.id, outletId: seeded.outletId });
      await db.insert(s.clientAttention).values({
        clientId: client.id,
        score: 10,
        reasons: [{ code: 'MYSTERY', weight: 10, since: '2026-11-01T00:00:00Z' }],
        computedAt: '2026-11-01T00:00:00Z',
      });
      const principal = await resolvePrincipal(db, seeded.coachUserId);
      const scope = resolveClientScope(principal, 'mine');
      if (!scope.ok) throw new Error(scope.error.code);
      try {
        await expect(
          listRoster(db, { scope: scope.value, query: { q: 'Mystery Code', sort, dir: 'asc' } }),
        ).rejects.toThrow('unknown roster status code MYSTERY');
      } finally {
        await db.delete(s.clientAttention).where(eq(s.clientAttention.clientId, client.id));
        await db.update(s.clients).set({ status: 'archived' }).where(eq(s.clients.id, client.id));
      }
    },
  );
});
