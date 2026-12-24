import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { and, eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { DateTime } from 'luxon';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { schema as s, seed, type Db, type SeedResult } from '@gymos/db';
import { resolvePrincipal } from '../identity';
import { completeCheckIn, updateAndRerunCheckIn } from './checkins';
import { resolveClientScope } from './client-scope';
import { createClient, listClients } from './clients';
import { measuredAtForClient } from './date-limits';
import { createGoal } from './goals';
import { getProgressSeries } from './progress';
import { listRoster } from './roster';
import { getTodayQueue } from './today';
import { latestWeightKg, listVitals, recordVitals } from './vitals';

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
      orgId: seeded.orgId,
      now: NOW,
    });
    const item = queue.groups.dueToday.find((row) => row.clientId === clientId);
    expect(item?.lastWeight?.kg).toBe(80);
    expect(item?.weights.map((w) => w.kg)).toEqual([90, 80]);
  });
});

const clientIn = async (timezone: string, dueOn = '2026-03-16') => {
  const [seededOutlet] = await db.select().from(s.outlets).where(eq(s.outlets.id, seeded.outletId));
  if (!seededOutlet) throw new Error('no seeded outlet');
  const [outlet] = await db
    .insert(s.outlets)
    .values({ ...seededOutlet, id: randomUUID(), name: timezone, timezone })
    .returning();
  if (!outlet) throw new Error('outlet insert failed');
  const principal = { userId: seeded.coachUserId, coachId: seeded.coachId, outletId: outlet.id };
  const { id } = await createClient(db, principal, {
    name: `Client in ${timezone}`,
    sex: 'M',
    dob: '1994-05-01',
    heightCm: 178,
    activityLevel: 1.55,
  });
  const goal = await createGoal(db, principal, id, {
    preset: 'LOSE',
    rate: 'CONSERVATIVE',
    startWeightKg: 95,
    targetWeightKg: 82,
  });
  expect(goal.ok).toBe(true);
  await db
    .update(s.checkIns)
    .set({ scheduledFor: dueOn })
    .where(and(eq(s.checkIns.clientId, id), eq(s.checkIns.status, 'DUE')));
  const nextSaveTime = () => wait(3);
  const checkIn = async (weightKg: number) => {
    await nextSaveTime();
    const done = await completeCheckIn(db, principal, id, {
      vitals: { weightKg, waistCm: 90 },
      adherenceRating: 4,
    });
    if (!done.ok) throw new Error(done.error.code);
    return done.value.checkInId;
  };
  const edit = async (checkInId: string, weightKg: number, coachNotes: string) => {
    await nextSaveTime();
    const edited = await updateAndRerunCheckIn(db, principal, checkInId, {
      vitals: { weightKg },
      adherenceRating: 4,
      coachNotes,
    });
    expect(edited.ok).toBe(true);
  };
  return {
    id,
    checkIn,
    edit,
    weighAt: (recordedAt: string, weightKg: number) =>
      recordVitals(db, principal, id, { recordedAt, weightKg }),
    weighNow: (weightKg: number) => recordVitals(db, principal, id, { weightKg }),
    weighOn: async (day: string, weightKg: number) => {
      await nextSaveTime();
      return recordVitals(db, principal, id, {
        recordedAt: await measuredAtForClient(db, id, day),
        weightKg,
      });
    },
    current: () => latestWeightKg(db, id),
    days: async () => (await listVitals(db, id)).map((row) => [row.recordedOn, row.weightKg]),
  };
};

describe('a weight entered for an earlier day that has one already (O652)', () => {
  it.each([
    ['Asia/Karachi', '2026-03-16T18:59:59.123456Z'],
    ['America/New_York', '2026-03-17T03:59:59.123456Z'],
    ['Pacific/Auckland', '2026-03-16T10:59:59.123456Z'],
  ])('is the current one after a weight late that day in %s', async (timezone, lateThatDay) => {
    const client = await clientIn(timezone);
    await client.weighAt(lateThatDay, 90);
    await client.weighOn('2026-03-16', 80);
    expect(await client.current()).toBe(80);
    await client.weighOn('2026-03-16', 85);
    expect(await client.current()).toBe(85);
    expect(await client.days()).toEqual([
      ['2026-03-16', 85],
      ['2026-03-16', 80],
      ['2026-03-16', 90],
    ]);
  });

  it('leaves the weight of a later day alone', async () => {
    const client = await clientIn('Asia/Karachi');
    await client.weighAt('2026-03-16T19:00:00Z', 90);
    await client.weighOn('2026-03-16', 80);
    expect(await client.current()).toBe(90);
    expect(await client.days()).toEqual([
      ['2026-03-17', 90],
      ['2026-03-16', 80],
    ]);
  });

  it('stays on its day where the clock skips midnight', async () => {
    const client = await clientIn('Asia/Beirut');
    await client.weighAt('2026-03-29T21:30:00Z', 90);
    await client.weighOn('2026-03-29', 80);
    expect(await client.current()).toBe(90);
    expect(await client.days()).toEqual([
      ['2026-03-30', 90],
      ['2026-03-29', 80],
    ]);
  });

  it('does not follow a reading that was replaced', async () => {
    const client = await clientIn('Asia/Karachi');
    const wrong = await client.weighAt('2026-03-16T18:00:00Z', 90);
    await db.insert(s.vitals).values({
      clientId: client.id,
      outletId: wrong.outletId,
      recordedBy: wrong.recordedBy,
      recordedAt: '2026-03-16T05:00:00Z',
      weightKg: 88,
      replacesId: wrong.id,
    });
    expect(await measuredAtForClient(db, client.id, '2026-03-16')).toBe('2026-03-16T07:00:00.000Z');
  });
});

describe('a check-in finished on its due day (O670)', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  const at = (instant: string) =>
    vi.useFakeTimers({ toFake: ['Date'], now: DateTime.fromISO(instant).toMillis() });

  it.each([
    ['Asia/Karachi', '+05:00'],
    ['America/New_York', '-04:00'],
  ])('gives way to a weight entered later that day in %s', async (timezone, offset) => {
    const client = await clientIn(timezone);
    at(`2026-03-16T10:00:00${offset}`);
    const checkInId = await client.checkIn(90);
    expect((await listVitals(db, client.id))[0]?.recordedAt).toBe(
      DateTime.fromISO(`2026-03-16T10:00:00${offset}`).toUTC().toISO(),
    );
    at(`2026-03-16T11:00:00${offset}`);
    await client.weighNow(80);
    expect(await client.current()).toBe(80);
    at(`2026-03-16T12:30:00${offset}`);
    await client.edit(checkInId, 90, 'a note');
    expect(await client.current()).toBe(80);
    await client.edit(checkInId, 85, 'corrected');
    expect(await client.current()).toBe(85);
  });

  it('is current after a weight from that morning in New York', async () => {
    const client = await clientIn('America/New_York');
    at('2026-03-16T08:00:00-04:00');
    await client.weighNow(90);
    at('2026-03-16T09:00:00-04:00');
    await client.checkIn(80);
    expect(await client.current()).toBe(80);
  });
});

describe('a late check-in (O670)', () => {
  it.each(['Pacific/Auckland', 'Asia/Karachi', 'America/New_York'])(
    'is stored at noon of its due day in %s, and a weight entered for that day replaces it',
    async (timezone) => {
      const client = await clientIn(timezone);
      await client.checkIn(90);
      const [row] = await listVitals(db, client.id);
      if (!row) throw new Error('no weight stored');
      expect(row.recordedOn).toBe('2026-03-16');
      expect(DateTime.fromISO(row.recordedAt, { zone: timezone }).hour).toBe(12);
      await client.weighOn('2026-03-16', 80);
      expect(await client.current()).toBe(80);
    },
  );
});

describe("a check-in's weight on Today", () => {
  it.each([
    ['Pacific/Auckland', '2026-03-16T23:00:00Z', '2026-03-15T23:00:00.000Z'],
    ['America/New_York', '2026-03-17T01:00:00Z', '2026-03-17T01:00:00.000Z'],
  ])("comes with the outlet's day in %s", async (timezone, finished, recordedAt) => {
    const client = await clientIn(timezone);
    vi.useFakeTimers({ toFake: ['Date'], now: DateTime.fromISO(finished).toMillis() });
    await client.checkIn(90);
    vi.useRealTimers();
    await db
      .update(s.checkIns)
      .set({ scheduledFor: '2026-03-18' })
      .where(and(eq(s.checkIns.clientId, client.id), eq(s.checkIns.status, 'DUE')));
    const scope = resolveClientScope(await resolvePrincipal(db, seeded.coachUserId), 'mine');
    if (!scope.ok) throw new Error(scope.error.code);
    const queue = await getTodayQueue(db, {
      scope: scope.value,
      coachId: seeded.coachId,
      orgId: seeded.orgId,
      now: DateTime.fromISO('2026-03-20T12:00:00Z'),
    });
    const item = queue.groups.overdue.find((row) => row.clientId === client.id);
    expect(item?.weights).toEqual([{ kg: 90, at: recordedAt, recordedOn: '2026-03-16' }]);
  });
});

describe('the weights of one day in the progress series (O671)', () => {
  const weights = async (clientId: string) => {
    const series = await getProgressSeries(db, clientId);
    return series?.events.flatMap((event) =>
      event.kind !== 'PLAN_PUBLISHED' && event.weightKg !== null
        ? [[event.kind, event.weightKg]]
        : [],
    );
  };

  it('end on the one entered last, whether from a check-in or on its own', async () => {
    const client = await clientIn('Asia/Karachi');
    const checkInId = await client.checkIn(90);
    await client.weighOn('2026-03-16', 80);
    expect(await weights(client.id)).toEqual([
      ['CHECK_IN', 90],
      ['VITALS', 80],
    ]);
    await client.edit(checkInId, 85, 'corrected');
    expect(await weights(client.id)).toEqual([
      ['VITALS', 80],
      ['CHECK_IN', 85],
    ]);
  });

  it('are in the order they were measured', async () => {
    const client = await clientIn('Asia/Karachi');
    await client.checkIn(90);
    await client.weighAt('2026-03-16T14:00:00Z', 80);
    await client.weighAt('2026-03-16T03:00:00Z', 91);
    expect(await weights(client.id)).toEqual([
      ['VITALS', 91],
      ['CHECK_IN', 90],
      ['VITALS', 80],
    ]);
  });
});

describe('a check-in weight entered last for its day (O652)', () => {
  const evening = [
    ['Asia/Karachi', '2026-03-16T14:00:00.123456Z'],
    ['America/New_York', '2026-03-16T23:00:00.123456Z'],
  ] as const;

  it.each(evening)('is current after a weight that evening in %s', async (timezone, at) => {
    const client = await clientIn(timezone);
    await client.weighAt(at, 90);
    await client.checkIn(80);
    expect(await client.current()).toBe(80);
    expect(await client.days()).toEqual([
      ['2026-03-16', 80],
      ['2026-03-16', 90],
    ]);
  });

  it.each(evening)('is current after an edit of the weight in %s', async (timezone, at) => {
    const client = await clientIn(timezone);
    const checkInId = await client.checkIn(90);
    await client.weighAt(at, 80);
    await client.edit(checkInId, 90, 'a note');
    expect(await client.current()).toBe(80);
    await client.edit(checkInId, 85, 'corrected');
    expect(await client.current()).toBe(85);
    await client.edit(checkInId, 85, 'another note');
    expect(await client.current()).toBe(85);
  });

  it.each(['Asia/Karachi', 'America/New_York'])(
    'is current after a weight entered for the day in %s',
    async (timezone) => {
      const client = await clientIn(timezone);
      await client.weighOn('2026-03-16', 90);
      const checkInId = await client.checkIn(80);
      expect(await client.current()).toBe(80);
      await client.weighOn('2026-03-16', 70);
      await client.edit(checkInId, 85, 'corrected');
      expect(await client.current()).toBe(85);
    },
  );

  it('leaves the weight of a later day alone', async () => {
    const client = await clientIn('Asia/Karachi');
    await client.weighAt('2026-03-16T19:00:00Z', 90);
    const checkInId = await client.checkIn(80);
    await client.edit(checkInId, 85, 'corrected');
    expect(await client.current()).toBe(90);
  });
});

describe('an edit of a check-in after a separate weight for the same moment (O655)', () => {
  it('leaves the current weight alone when the weight is as it was, also twice', async () => {
    const client = await clientIn('Asia/Karachi');
    const checkInId = await client.checkIn(90.13);
    await client.weighOn('2026-03-16', 80);
    await client.edit(checkInId, 90.13, 'first note');
    expect(await client.current()).toBe(80);
    await client.edit(checkInId, 90.1301, 'second note');
    expect(await client.current()).toBe(80);
  });

  it('counts as saved now when the weight changes, and stays there after a note', async () => {
    const client = await clientIn('Asia/Karachi');
    const checkInId = await client.checkIn(90);
    await client.weighOn('2026-03-16', 80);
    await client.edit(checkInId, 85, 'corrected');
    expect(await client.current()).toBe(85);
    await client.edit(checkInId, 85, 'a note');
    expect(await client.current()).toBe(85);
  });
});
