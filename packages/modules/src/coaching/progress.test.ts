import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { DateTime } from 'luxon';
import { beforeAll, describe, expect, it } from 'vitest';
import { schema as s, seed, type Db, type SeedResult } from '@gymos/db';
import { getProgressSeries, type ProgressSeries } from './progress';
import { listVitals } from './vitals';

const migrationsFolder = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../db/migrations',
);

// 02:00 UTC on the 10th is 22:00 on the 9th in New York, and 07:00 on the 10th in Karachi.
const NOW = DateTime.fromISO('2026-08-10T02:00:00Z');
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const TARGETS = { kcal: 2000, proteinG: 150, fatG: 65, carbsG: 180, fiberG: 28 };

let db: Db;
let seeded: SeedResult;
let series: ProgressSeries;
const ids: Record<string, string> = {};

const insertOne = async <T>(rows: Promise<T[]>): Promise<T> => {
  const [row] = await rows;
  if (row === undefined) throw new Error('insert returned no row');
  return row;
};

beforeAll(async () => {
  const pglite = drizzle(new PGlite(), { schema: s });
  await migrate(pglite, { migrationsFolder });
  db = pglite as unknown as Db;
  // The seeded demo client (Karachi) has its own goal, check-ins and vitals: none may leak in.
  seeded = await seed(db);
  const { coachId, coachUserId, demoClientId, orgId, outletId: karachi } = seeded;
  await db.insert(s.mealPlans).values({
    clientId: demoClientId,
    coachId,
    outletId: karachi,
    version: 1,
    status: 'PUBLISHED',
    targets: TARGETS,
    publishedAt: '2026-07-05T10:00:00Z',
  });

  // A client in a New York outlet, so its calendar days differ from the demo client's.
  const outlet = await insertOne(
    db
      .insert(s.outlets)
      .values({ orgId, name: 'NY branch', timezone: 'America/New_York' })
      .returning(),
  );
  const outletId = outlet.id;
  const client = await insertOne(
    db.insert(s.clients).values({ outletId, name: 'Nadia', sex: 'F' }).returning(),
  );
  ids.client = client.id;
  const goal = (startDate: string, startWeightKg: number, status: 'ACTIVE' | 'SUPERSEDED') =>
    insertOne(
      db
        .insert(s.clientGoals)
        .values({
          clientId: client.id,
          outletId,
          preset: 'LOSE',
          rate: 'STANDARD',
          startDate,
          startWeightKg,
          targetWeightKg: 80,
          targetDate: '2026-12-01',
          expectedWeeklyDeltaKg: -0.5,
          status,
          createdAt: `${startDate}T00:00:00Z`,
        })
        .returning(),
    );
  const oldGoal = await goal('2026-06-01', 95, 'SUPERSEDED');
  const activeGoal = await goal('2026-07-01', 90, 'ACTIVE');
  ids.oldGoal = oldGoal.id;
  ids.goal = activeGoal.id;

  const vitals = (recordedAt: string, weightKg: number) =>
    insertOne(
      db
        .insert(s.vitals)
        .values({ clientId: client.id, outletId, recordedAt, recordedBy: coachUserId, weightKg })
        .returning(),
    );
  const checkIn = async (
    name: string,
    goalId: string,
    scheduledFor: string,
    status: 'DUE' | 'COMPLETED' | 'SKIPPED',
    done?: { completedAt: string; weightKg: number; adherenceRating: number },
  ) => {
    const linked =
      done === undefined ? null : await vitals(`${scheduledFor}T12:00:00Z`, done.weightKg);
    const row = await insertOne(
      db
        .insert(s.checkIns)
        .values({
          clientId: client.id,
          outletId,
          goalId,
          scheduledFor,
          status,
          ...(done === undefined
            ? {}
            : {
                completedAt: done.completedAt,
                adherenceRating: done.adherenceRating,
                vitalsId: linked?.id ?? null,
                engineOutput: { type: 'HOLD', confidence: 0.8, reasons: [] },
              }),
        })
        .returning(),
    );
    ids[name] = row.id;
  };

  await checkIn('c0', oldGoal.id, '2026-06-10', 'COMPLETED', {
    completedAt: '2026-06-10T15:00:00Z',
    weightKg: 93,
    adherenceRating: 3,
  });
  // Submitted at 23:00 New York time, which is already the next day in UTC (bug 4's shape).
  await checkIn('c1', activeGoal.id, '2026-07-09', 'COMPLETED', {
    completedAt: '2026-07-10T03:00:00Z',
    weightKg: 89.4,
    adherenceRating: 4,
  });
  await checkIn('c2', activeGoal.id, '2026-07-16', 'SKIPPED');
  await checkIn('c3', activeGoal.id, '2026-07-23', 'COMPLETED', {
    completedAt: '2026-07-23 16:00:00+00',
    weightKg: 88.9,
    adherenceRating: 5,
  });
  await checkIn('c4', activeGoal.id, '2026-08-06', 'DUE');
  // 22:30 on the 19th in New York; the 20th in UTC and in Karachi.
  ids.v2 = (await vitals('2026-07-20T02:30:00Z', 89)).id;

  const plan = async (
    name: string,
    version: number,
    status: 'SUPERSEDED' | 'PUBLISHED' | 'DRAFT',
    publishedAt: string | null,
  ) => {
    const row = await insertOne(
      db
        .insert(s.mealPlans)
        .values({
          clientId: client.id,
          coachId,
          outletId,
          version,
          status,
          targets: TARGETS,
          publishedAt,
        })
        .returning(),
    );
    ids[name] = row.id;
  };
  await plan('p1', 1, 'SUPERSEDED', '2026-07-02T01:00:00Z');
  await plan('p2', 2, 'PUBLISHED', '2026-07-23T15:00:00Z');
  await plan('p3', 3, 'DRAFT', null);

  const loaded = await getProgressSeries(db, client.id, NOW);
  if (loaded === null) throw new Error('series missing');
  series = loaded;
});

describe('getProgressSeries', () => {
  it("puts the client's check-ins, unlinked vitals and plan publishes on one axis, oldest first", () => {
    expect(series.events.map((e) => [e.kind, e.id, e.date])).toEqual([
      ['CHECK_IN', ids.c0, '2026-06-10'],
      ['PLAN_PUBLISHED', ids.p1, '2026-07-01'],
      ['CHECK_IN', ids.c1, '2026-07-09'],
      ['CHECK_IN', ids.c2, '2026-07-16'],
      ['VITALS', ids.v2, '2026-07-19'],
      ['PLAN_PUBLISHED', ids.p2, '2026-07-23'],
      ['CHECK_IN', ids.c3, '2026-07-23'],
      ['CHECK_IN', ids.c4, '2026-08-06'],
    ]);
  });

  it('dates a check-in by its scheduled day, not the UTC day it was submitted (bug 4)', () => {
    expect(series.events.find((e) => e.id === ids.c1)).toMatchObject({
      date: '2026-07-09',
      completedAt: '2026-07-10T03:00:00.000Z',
    });
  });

  it('gives each check-in its weight, change, adherence and verdict', () => {
    const checkIns = series.events.filter((e) => e.kind === 'CHECK_IN');
    expect(
      checkIns.map((e) => [e.status, e.weightKg, e.changeKg, e.adherenceRating, e.verdict]),
    ).toEqual([
      // The old goal's only check-in compares to that goal's start weight.
      ['COMPLETED', 93, -2, 3, 'HOLD'],
      // The active goal's first weighed check-in compares to its start weight...
      ['COMPLETED', 89.4, -0.6, 4, 'HOLD'],
      ['SKIPPED', null, null, null, null],
      // ...and the next one to the previous weighed check-in, past the skipped week.
      ['COMPLETED', 88.9, -0.5, 5, 'HOLD'],
      ['DUE', null, null, null, null],
    ]);
    expect(checkIns.map((e) => e.goalId)).toEqual([
      ids.oldGoal,
      ids.goal,
      ids.goal,
      ids.goal,
      ids.goal,
    ]);
  });

  it("dates vitals and publishes in the client's outlet zone, and sends instants as strict ISO", () => {
    expect(series.events.find((e) => e.id === ids.v2)).toEqual(
      expect.objectContaining({ recordedAt: '2026-07-20T02:30:00.000Z', weightKg: 89 }),
    );
    const published = series.events.filter((e) => e.kind === 'PLAN_PUBLISHED');
    expect(published.map((e) => [e.version, e.status, e.publishedAt])).toEqual([
      [1, 'SUPERSEDED', '2026-07-02T01:00:00.000Z'],
      [2, 'PUBLISHED', '2026-07-23T15:00:00.000Z'],
    ]);
    expect(series.events.find((e) => e.kind === 'CHECK_IN' && e.id === ids.c3)).toMatchObject({
      completedAt: '2026-07-23T16:00:00.000Z',
    });
  });

  it("gives the outlet's today and the active goal, with every date-only field as YYYY-MM-DD", () => {
    expect(series.today).toBe('2026-08-09');
    expect(series.goal).toMatchObject({
      id: ids.goal,
      startDate: '2026-07-01',
      startWeightKg: 90,
      targetWeightKg: 80,
      targetDate: '2026-12-01',
      expectedWeeklyDeltaKg: -0.5,
      status: 'ACTIVE',
    });
    const dates = [
      series.today,
      series.goal?.startDate,
      series.goal?.targetDate,
      ...series.events.map((e) => e.date),
    ];
    for (const date of dates) expect(date).toMatch(DATE_ONLY);
  });

  it("returns every check-in of a client with more than a year of them, and no other client's", async () => {
    const { outletId } = seeded;
    const client = await insertOne(
      db.insert(s.clients).values({ outletId, name: 'Year', sex: 'M' }).returning(),
    );
    const goal = await insertOne(
      db
        .insert(s.clientGoals)
        .values({
          clientId: client.id,
          outletId,
          preset: 'LOSE',
          rate: 'STANDARD',
          startDate: '2025-06-02',
          startWeightKg: 100,
          expectedWeeklyDeltaKg: -0.5,
        })
        .returning(),
    );
    const start = DateTime.fromISO('2025-06-02', { zone: 'utc' });
    await db.insert(s.checkIns).values(
      Array.from({ length: 55 }, (_, week) => ({
        clientId: client.id,
        outletId,
        goalId: goal.id,
        scheduledFor: start.plus({ weeks: week }).toISODate() ?? '',
        status: 'SKIPPED' as const,
      })),
    );
    const year = await getProgressSeries(db, client.id, NOW);
    expect(year?.events.filter((e) => e.kind === 'CHECK_IN')).toHaveLength(55);
    expect(year?.events.every((e) => e.kind === 'CHECK_IN' && e.goalId === goal.id)).toBe(true);
    // The pilot outlet is in Karachi, where 02:00 UTC on the 10th is already the 10th.
    expect(year?.today).toBe('2026-08-10');
  });

  it('returns every vitals entry of a client with more than 200 of them', async () => {
    const { coachUserId, outletId } = seeded;
    const client = await insertOne(
      db.insert(s.clients).values({ outletId, name: 'Daily', sex: 'F' }).returning(),
    );
    const start = DateTime.fromISO('2025-08-01T06:00:00Z');
    await db.insert(s.vitals).values(
      Array.from({ length: 250 }, (_, day) => ({
        clientId: client.id,
        outletId,
        recordedAt: start.plus({ days: day }).toISO() ?? '',
        recordedBy: coachUserId,
        weightKg: 80,
      })),
    );
    const daily = await getProgressSeries(db, client.id, NOW);
    expect(daily?.events.filter((e) => e.kind === 'VITALS')).toHaveLength(250);
  });

  it('is null for a client that does not exist', async () => {
    expect(await getProgressSeries(db, crypto.randomUUID(), NOW)).toBeNull();
  });
});

describe('listVitals', () => {
  it("adds each reading's day in the client's outlet zone as recordedOn", async () => {
    const rows = await listVitals(db, ids.client ?? '');
    expect(rows.find((r) => r.id === ids.v2)).toMatchObject({
      recordedAt: '2026-07-20T02:30:00.000Z',
      recordedOn: '2026-07-19',
    });
    for (const row of rows) expect(row.recordedOn).toMatch(DATE_ONLY);
  });
});
