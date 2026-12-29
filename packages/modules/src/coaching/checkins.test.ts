import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { and, count, eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { DateTime } from 'luxon';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type * as Nutrition from '@gymos/core/nutrition';
import {
  isoDate,
  nowIso,
  parseDbTimestamp,
  schema as s,
  seed,
  type Db,
  type SeedResult,
} from '@gymos/db';
import {
  completeCheckIn,
  listCheckIns,
  updateAndRerunCheckIn,
  type CompleteCheckInInput,
} from './checkins';
import { createClient } from './clients';
import { createGoal } from './goals';
import { getProgressSeries } from './progress';
import { latestWeightKg, listVitals, recordVitals } from './vitals';

/** Every input the adaptive engine is given, so a test can assert on the weigh-ins it reads. */
const engineInputs = vi.hoisted((): Nutrition.AdaptiveInput[] => []);
/** Set to make the engine's next call throw, so a test can fail a re-run after its vitals write. */
const engineFailure = vi.hoisted(() => ({ next: false }));
vi.mock('@gymos/core/nutrition', async (importOriginal) => {
  const actual = await importOriginal<typeof Nutrition>();
  return {
    ...actual,
    evaluateProgress: (input: Nutrition.AdaptiveInput) => {
      engineInputs.push(input);
      if (engineFailure.next) {
        engineFailure.next = false;
        throw new Error('engine failure (test)');
      }
      return actual.evaluateProgress(input);
    },
  };
});

const migrationsFolder = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../db/migrations',
);

let db: Db;
let seeded: SeedResult;
let completedId: string;
let dueId: string;

beforeAll(async () => {
  const client = new PGlite();
  const pglite = drizzle(client, { schema: s });
  await migrate(pglite, { migrationsFolder });
  db = pglite as unknown as Db;
  seeded = await seed(db);

  const completed = await db
    .select()
    .from(s.checkIns)
    .where(and(eq(s.checkIns.clientId, seeded.demoClientId), eq(s.checkIns.status, 'COMPLETED')))
    .limit(1);
  const due = await db
    .select()
    .from(s.checkIns)
    .where(and(eq(s.checkIns.clientId, seeded.demoClientId), eq(s.checkIns.status, 'DUE')))
    .limit(1);

  const firstCompleted = completed[0];
  const firstDue = due[0];
  if (!firstCompleted || !firstDue) throw new Error('seed missing check-ins');
  completedId = firstCompleted.id;
  dueId = firstDue.id;
}, 60_000);

describe('updateAndRerunCheckIn', () => {
  const principal = () => ({
    userId: seeded.coachUserId,
    coachId: seeded.coachId,
    outletId: seeded.outletId,
  });

  it('requires weight and adherence in its input (rulings O9)', () => {
    const inputs: CompleteCheckInInput[] = [
      // @ts-expect-error vitals are required
      { adherenceRating: 4 },
      // @ts-expect-error vitals need a weight
      { vitals: { waistCm: 90 }, adherenceRating: 4 },
      // @ts-expect-error adherence is required
      { vitals: { weightKg: 84 } },
    ];
    expect(inputs).toHaveLength(3);
  });

  it('rejects non-COMPLETED check-ins', async () => {
    const result = await updateAndRerunCheckIn(db, principal(), dueId, {
      vitals: { weightKg: 84 },
      adherenceRating: 4,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('NOT_COMPLETED');
  });

  it('updates engine output without inserting a new DUE', async () => {
    const [beforeDue] = await db
      .select({ n: count() })
      .from(s.checkIns)
      .where(and(eq(s.checkIns.clientId, seeded.demoClientId), eq(s.checkIns.status, 'DUE')));

    const result = await updateAndRerunCheckIn(db, principal(), completedId, {
      vitals: { weightKg: 84.5 },
      adherenceRating: 5,
      coachNotes: 'Re-run smoke test',
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.value.checkInId).toBe(completedId);
    expect(result.value.verdict.type).toBeTruthy();

    const [row] = await db.select().from(s.checkIns).where(eq(s.checkIns.id, completedId));
    expect(row?.coachNotes).toBe('Re-run smoke test');
    expect(row?.adherenceRating).toBe(5);
    expect(row?.status).toBe('COMPLETED');
    expect((row?.engineOutput as { type?: string } | null)?.type).toBe(result.value.verdict.type);

    const [afterDue] = await db
      .select({ n: count() })
      .from(s.checkIns)
      .where(and(eq(s.checkIns.clientId, seeded.demoClientId), eq(s.checkIns.status, 'DUE')));
    expect(afterDue?.n).toBe(beforeDue?.n);
  });
});

describe('listCheckIns', () => {
  it('returns linked weightKg for completed check-ins and null when unlinked', async () => {
    const [vital] = await db
      .insert(s.vitals)
      .values({
        clientId: seeded.demoClientId,
        outletId: seeded.outletId,
        recordedAt: nowIso(),
        recordedBy: seeded.coachUserId,
        source: 'coach',
        weightKg: 83.25,
      })
      .returning();
    if (!vital) throw new Error('vitals insert failed');

    await db.update(s.checkIns).set({ vitalsId: vital.id }).where(eq(s.checkIns.id, completedId));

    const items = await listCheckIns(db, seeded.demoClientId);
    const linked = items.find((row) => row.id === completedId);
    const due = items.find((row) => row.id === dueId);
    const unlinkedCompleted = items.find(
      (row) => row.status === 'COMPLETED' && row.id !== completedId,
    );

    expect(linked?.weightKg).toBe(83.25);
    expect(linked?.vitalsId).toBe(vital.id);
    expect(due?.status).toBe('DUE');
    expect(due?.weightKg).toBeNull();
    expect(due?.vitalsId).toBeNull();
    expect(unlinkedCompleted?.weightKg).toBeNull();
  });
});

describe('separate weights on the day of a check-in', () => {
  const weightsFor = async (timezone: string, readings: [string, number][]) => {
    const [seededOutlet] = await db
      .select()
      .from(s.outlets)
      .where(eq(s.outlets.id, seeded.outletId));
    if (!seededOutlet) throw new Error('no seeded outlet');
    const [outlet] = await db
      .insert(s.outlets)
      .values({ ...seededOutlet, id: randomUUID(), name: timezone, timezone })
      .returning();
    if (!outlet) throw new Error('outlet insert failed');
    const principal = {
      userId: seeded.coachUserId,
      coachId: seeded.coachId,
      outletId: outlet.id,
    };
    const client = await createClient(db, principal, {
      name: `Weights in ${timezone}`,
      sex: 'M',
      dob: '1994-05-01',
      heightCm: 178,
      activityLevel: 1.55,
    });
    const goal = await createGoal(db, principal, client.id, {
      preset: 'LOSE',
      rate: 'CONSERVATIVE',
      startWeightKg: 90,
      targetWeightKg: 82,
    });
    expect(goal.ok).toBe(true);
    await db
      .update(s.checkIns)
      .set({ scheduledFor: '2026-03-16' })
      .where(and(eq(s.checkIns.clientId, client.id), eq(s.checkIns.status, 'DUE')));
    for (const [recordedAt, weightKg] of readings)
      await recordVitals(db, principal, client.id, { recordedAt, weightKg });
    const given = () => {
      const input = engineInputs.at(-1);
      return {
        latest: input?.weightKg,
        heightCm: input?.heightCm,
        counted: input?.weighIns.filter(({ t }) => t <= input.now).map((w) => w.weightKg),
      };
    };
    const body = { vitals: { weightKg: 88 }, adherenceRating: 4 as const };
    const done = await completeCheckIn(db, principal, client.id, body);
    if (!done.ok) throw new Error(done.error.code);
    const completed = given();
    const edited = await updateAndRerunCheckIn(db, principal, done.value.checkInId, body);
    expect(edited.ok).toBe(true);
    expect(given()).toEqual(completed);
    return completed;
  };

  it('counts the due day at a gym west of UTC, and not the day after', async () => {
    expect(
      await weightsFor('America/New_York', [
        ['2026-03-16T16:00:00Z', 89],
        ['2026-03-17T03:30:00Z', 88.5],
        ['2026-03-17T16:00:00Z', 70],
      ]),
    ).toEqual({ latest: 88, heightCm: 178, counted: [89, 88.5, 88] });
  });

  it('counts the due day at a gym east of UTC, and not the day after', async () => {
    expect(
      await weightsFor('Pacific/Auckland', [
        ['2026-03-15T23:00:00Z', 89],
        ['2026-03-16T11:30:00Z', 70],
      ]),
    ).toEqual({ latest: 88, heightCm: 178, counted: [89, 88] });
  });
});

describe('adaptive engine data sufficiency', () => {
  const principal = () => ({
    userId: seeded.coachUserId,
    coachId: seeded.coachId,
    outletId: seeded.outletId,
  });

  it('refuses a check-in and its edit without a height, and saves nothing', async () => {
    const client = await createClient(db, principal(), {
      name: 'No height',
      sex: 'F',
      dob: '1990-01-01',
      heightCm: 165,
      activityLevel: 1.55,
    });
    const goal = await createGoal(db, principal(), client.id, {
      preset: 'LOSE',
      rate: 'STANDARD',
      startWeightKg: 80,
      targetWeightKg: 70,
    });
    expect(goal.ok).toBe(true);
    const heightIs = (heightCm: number | null) =>
      db.update(s.clients).set({ heightCm }).where(eq(s.clients.id, client.id));
    const savedVitals = async () =>
      (await db.select().from(s.vitals).where(eq(s.vitals.clientId, client.id))).length;
    const body = { vitals: { weightKg: 80 }, adherenceRating: 4 as const };
    const refusal = {
      ok: false,
      error: { code: 'CLIENT_PROFILE_INCOMPLETE', missing: ['heightCm'] },
    };

    await heightIs(null);
    const before = await savedVitals();
    expect(await completeCheckIn(db, principal(), client.id, body)).toEqual(refusal);
    expect(await savedVitals()).toBe(before);

    await heightIs(165);
    const done = await completeCheckIn(db, principal(), client.id, body);
    if (!done.ok) throw new Error(done.error.code);
    await heightIs(null);
    const after = await savedVitals();
    expect(await updateAndRerunCheckIn(db, principal(), done.value.checkInId, body)).toEqual(
      refusal,
    );
    expect(await savedVitals()).toBe(after);
  });

  it('refers on blood pressure at the first check-in and on heart rate at the second', async () => {
    const client = await createClient(db, principal(), {
      name: 'First check-in',
      sex: 'F',
      dob: '1990-01-01',
      heightCm: 165,
      activityLevel: 1.55,
    });
    const goal = await createGoal(db, principal(), client.id, {
      preset: 'LOSE',
      rate: 'STANDARD',
      startWeightKg: 80,
      targetWeightKg: 70,
    });
    expect(goal.ok).toBe(true);
    const checkIn = async (vitals: CompleteCheckInInput['vitals']) => {
      const result = await completeCheckIn(db, principal(), client.id, {
        vitals,
        adherenceRating: 4,
      });
      if (!result.ok) throw new Error(result.error.code);
      return result.value.verdict;
    };

    const first = await checkIn({ weightKg: 80, bpSystolic: 185, bpDiastolic: 95, restingHr: 60 });
    expect(first).toMatchObject({ type: 'REFER_REVIEW', flags: ['BP_CRISIS'] });
    expect(first).not.toHaveProperty('actualWeeklyDeltaKg');
    const [attention] = await db
      .select({ score: s.clientAttention.score })
      .from(s.clientAttention)
      .where(eq(s.clientAttention.clientId, client.id));
    expect(attention?.score).toBe(100);

    const second = await checkIn({ weightKg: 79.5, restingHr: 80 });
    expect(second).toMatchObject({ type: 'REFER_REVIEW', flags: ['RHR_SPIKE'] });
  });

  describe('the date the engine gets for the last change of calories', () => {
    const historyOf = async (outletId: string) => {
      const client = await createClient(
        db,
        { ...principal(), outletId },
        {
          name: 'Calorie history',
          sex: 'M',
          dob: '1994-05-01',
          heightCm: 178,
          activityLevel: 1.55,
        },
      );
      const goal = await createGoal(db, principal(), client.id, {
        preset: 'LOSE',
        rate: 'CONSERVATIVE',
        startWeightKg: 90,
        targetWeightKg: 82,
      });
      expect(goal.ok).toBe(true);
      const publish = async (version: number, kcal: number, ...times: string[]) => {
        const [plan] = await db
          .insert(s.mealPlans)
          .values({
            clientId: client.id,
            coachId: seeded.coachId,
            outletId,
            version,
            status: 'SUPERSEDED',
            targets: { kcal, proteinG: 150, fatG: 60, carbsG: 200, fiberG: 30 },
            publishedAt: times.at(-1) ?? null,
          })
          .returning();
        if (!plan) throw new Error('plan insert failed');
        await db.insert(s.auditLog).values(
          times.map((createdAt) => ({
            action: 'plan.publish',
            resourceType: 'meal_plan',
            resourceId: plan.id,
            createdAt,
          })),
        );
      };
      const sinceAt = async (scheduledFor: string) => {
        await db
          .update(s.checkIns)
          .set({ scheduledFor })
          .where(and(eq(s.checkIns.clientId, client.id), eq(s.checkIns.status, 'DUE')));
        const result = await completeCheckIn(db, { ...principal(), outletId }, client.id, {
          vitals: { weightKg: 90 },
          adherenceRating: 4,
        });
        if (!result.ok) throw new Error(result.error.code);
        const completed = engineInputs.at(-1)?.kcalUnchangedSince;
        const rerun = await updateAndRerunCheckIn(
          db,
          { ...principal(), outletId },
          result.value.checkInId,
          { vitals: { weightKg: 90 }, adherenceRating: 4 },
        );
        expect(rerun.ok).toBe(true);
        expect(engineInputs.at(-1)?.kcalUnchangedSince).toBe(completed);
        return completed === undefined ? undefined : new Date(completed).toISOString();
      };
      return { clientId: client.id, publish, sinceAt };
    };

    it('is the first publish of the latest plans with the same calories', async () => {
      const { publish, sinceAt } = await historyOf(seeded.outletId);
      await publish(1, 2200, '2026-02-02T15:00:00Z');
      await publish(2, 2000, '2026-03-02T15:00:00Z');
      await publish(3, 2000, '2026-03-16T15:00:00Z');
      await publish(4, 1900, '2026-04-06T15:00:00Z');

      expect(await sinceAt('2026-01-26')).toBeUndefined();
      expect(await sinceAt('2026-02-16')).toBe('2026-02-01T19:00:00.000Z');
      expect(await sinceAt('2026-03-30')).toBe('2026-03-01T19:00:00.000Z');
      expect(await sinceAt('2026-04-06')).toBe('2026-04-05T19:00:00.000Z');
    });

    it('stays when a held plan is published again', async () => {
      const { publish, sinceAt } = await historyOf(seeded.outletId);
      await publish(1, 2000, '2026-03-02T15:00:00Z', '2026-04-10T15:00:00Z');
      expect(await sinceAt('2026-04-13')).toBe('2026-03-01T19:00:00.000Z');
    });

    it('counts a plan that came back after another one from its last publish', async () => {
      const { publish, sinceAt } = await historyOf(seeded.outletId);
      await publish(1, 2200, '2026-01-05T15:00:00Z', '2026-04-20T15:00:00Z');
      await publish(2, 2000, '2026-03-23T15:00:00Z');
      expect(await sinceAt('2026-04-06')).toBe('2026-03-22T19:00:00.000Z');
      expect(await sinceAt('2026-04-27')).toBe('2026-04-19T19:00:00.000Z');
    });

    it('leaves out the rating of the day the calories changed, also when a check-in is edited (O565)', async () => {
      const { clientId, publish } = await historyOf(seeded.outletId);
      await publish(1, 2000, '2026-03-02T15:00:00Z');
      await db
        .update(s.clientGoals)
        .set({ expectedWeeklyDeltaKg: -0.25 })
        .where(eq(s.clientGoals.clientId, clientId));
      await db
        .update(s.checkIns)
        .set({ scheduledFor: '2026-03-02' })
        .where(and(eq(s.checkIns.clientId, clientId), eq(s.checkIns.status, 'DUE')));
      const plateau = [{ code: 'PLATEAU', meanAdherence: 4 }];

      let last: Awaited<ReturnType<typeof completeCheckIn>> | undefined;
      for (const [weightKg, adherenceRating] of [
        [80, 1],
        [80.2, 4],
        [80, 4],
        [80.1, 4],
        [80.15, 4],
      ] as const) {
        last = await completeCheckIn(db, principal(), clientId, {
          vitals: { weightKg },
          adherenceRating,
        });
      }
      if (!last?.ok) throw new Error('check-in not completed');
      expect(last.value.verdict.reasonData).toMatchObject(plateau);

      const edited = await updateAndRerunCheckIn(db, principal(), last.value.checkInId, {
        vitals: { weightKg: 80.15 },
        adherenceRating: 4,
      });
      if (!edited.ok) throw new Error(edited.error.code);
      expect(edited.value.verdict.reasonData).toMatchObject(plateau);
    });

    it("is a day of the client's gym, not a UTC day", async () => {
      const [seededOutlet] = await db
        .select()
        .from(s.outlets)
        .where(eq(s.outlets.id, seeded.outletId));
      if (!seededOutlet) throw new Error('no seeded outlet');
      const [outlet] = await db
        .insert(s.outlets)
        .values({
          ...seededOutlet,
          id: randomUUID(),
          name: 'New York',
          timezone: 'America/New_York',
        })
        .returning();
      if (!outlet) throw new Error('outlet insert failed');
      const { publish, sinceAt } = await historyOf(outlet.id);
      await publish(1, 2200, '2026-02-02T15:00:00Z');
      await publish(2, 2000, '2026-03-03T01:00:00Z');
      expect(await sinceAt('2026-03-02')).toBe('2026-03-02T05:00:00.000Z');
    });
  });

  it('gives the engine every adherence rating so far with its week, also when a check-in is edited', async () => {
    const client = await createClient(db, principal(), {
      name: 'Adherence weeks',
      sex: 'M',
      dob: '1994-05-01',
      heightCm: 178,
      activityLevel: 1.55,
    });
    const goal = await createGoal(db, principal(), client.id, {
      preset: 'LOSE',
      rate: 'CONSERVATIVE',
      startWeightKg: 90,
      targetWeightKg: 82,
    });
    expect(goal.ok).toBe(true);
    await db
      .update(s.checkIns)
      .set({ scheduledFor: '2026-03-02' })
      .where(and(eq(s.checkIns.clientId, client.id), eq(s.checkIns.status, 'DUE')));
    const given = () =>
      engineInputs
        .at(-1)
        ?.adherenceRatings.map(({ t, rating }) => [new Date(t).toISOString().slice(0, 10), rating])
        .sort();

    const checkInIds: string[] = [];
    for (const adherenceRating of [1, 2, 3, 4, 5] as const) {
      const result = await completeCheckIn(db, principal(), client.id, {
        vitals: { weightKg: 90 },
        adherenceRating,
      });
      if (!result.ok) throw new Error(result.error.code);
      checkInIds.push(result.value.checkInId);
    }
    expect(given()).toEqual([
      ['2026-03-02', 1],
      ['2026-03-09', 2],
      ['2026-03-16', 3],
      ['2026-03-23', 4],
      ['2026-03-30', 5],
    ]);

    const fourth = checkInIds[3];
    if (fourth === undefined) throw new Error('no fourth check-in');
    const edited = await updateAndRerunCheckIn(db, principal(), fourth, {
      vitals: { weightKg: 90 },
      adherenceRating: 2,
    });
    expect(edited.ok).toBe(true);
    expect(given()).toEqual([
      ['2026-03-02', 1],
      ['2026-03-09', 2],
      ['2026-03-16', 3],
      ['2026-03-23', 2],
    ]);
  });

  it('dates catch-up check-ins by scheduled week so later weeks are not INSUFFICIENT_DATA', async () => {
    const client = await createClient(db, principal(), {
      name: 'Catch-up Client',
      sex: 'M',
      dob: '1994-05-01',
      heightCm: 178,
      activityLevel: 1.55,
    });
    await recordVitals(db, principal(), client.id, { weightKg: 90 });
    const goal = await createGoal(db, principal(), client.id, {
      preset: 'LOSE',
      rate: 'CONSERVATIVE',
      startWeightKg: 90,
      targetWeightKg: 82,
    });
    expect(goal.ok).toBe(true);

    const types: string[] = [];
    for (let week = 0; week < 5; week += 1) {
      const result = await completeCheckIn(db, principal(), client.id, {
        vitals: { weightKg: 90 - week * 0.4 },
        adherenceRating: 4,
      });
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      types.push(result.value.verdict.type);
    }

    expect(types[2]).toBe('INSUFFICIENT_DATA');
    const later = types.slice(3);
    expect(later.length).toBeGreaterThan(0);
    for (const type of later) {
      expect(type).not.toBe('INSUFFICIENT_DATA');
    }
  });

  it('re-running every seeded completed check-in keeps every weigh-in of the later weeks', async () => {
    const completed = await db
      .select()
      .from(s.checkIns)
      .where(and(eq(s.checkIns.clientId, seeded.demoClientId), eq(s.checkIns.status, 'COMPLETED')))
      .orderBy(s.checkIns.scheduledFor);

    const verdicts: { scheduledFor: string; codes: string[] }[] = [];
    for (const row of completed) {
      const result = await updateAndRerunCheckIn(db, principal(), row.id, {
        vitals: { weightKg: 85 },
        adherenceRating: 4,
      });
      expect(result.ok).toBe(true);
      if (!result.ok) continue;
      verdicts.push({
        scheduledFor: row.scheduledFor,
        codes: result.value.verdict.reasonData.map((reason) => reason.code),
      });
    }

    const later = verdicts.slice(2);
    expect(later.length).toBeGreaterThan(0);
    for (const row of later) {
      expect(row.codes, row.scheduledFor).not.toContain('NOT_ENOUGH_WEIGH_INS');
    }
  });

  it('does not return INSUFFICIENT_DATA for the seeded client due check-in', async () => {
    const result = await completeCheckIn(db, principal(), seeded.demoClientId, {
      vitals: { weightKg: 84.0 },
      adherenceRating: 4,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.verdict.type, JSON.stringify(result.value.verdict)).not.toBe(
      'INSUFFICIENT_DATA',
    );
  });
});

describe('the time of a weigh-in taken at a check-in', () => {
  const principal = () => ({
    userId: seeded.coachUserId,
    coachId: seeded.coachId,
    outletId: seeded.outletId,
  });

  const checkInDueIn = async (name: string, days: number) => {
    const client = await createClient(db, principal(), {
      name,
      sex: 'M',
      heightCm: 178,
      activityLevel: 1.55,
    });
    const goal = await createGoal(db, principal(), client.id, {
      preset: 'LOSE',
      rate: 'CONSERVATIVE',
      startWeightKg: 78,
      targetWeightKg: 72,
    });
    if (!goal.ok) throw new Error(goal.error.code);
    const scheduledFor = isoDate(DateTime.utc().plus({ days }));
    await db
      .update(s.checkIns)
      .set({ scheduledFor })
      .where(and(eq(s.checkIns.clientId, client.id), eq(s.checkIns.status, 'DUE')));
    const result = await completeCheckIn(db, principal(), client.id, {
      vitals: { weightKg: 77.2 },
      adherenceRating: 4,
    });
    if (!result.ok) throw new Error(result.error.code);
    return { clientId: client.id, scheduledFor, ...result.value };
  };

  const recordedAtOf = async (vitalsId: string | null) => {
    if (vitalsId === null) throw new Error('check-in has no vitals row');
    const [row] = await db.select().from(s.vitals).where(eq(s.vitals.id, vitalsId));
    if (!row) throw new Error('vitals row missing');
    return parseDbTimestamp(row.recordedAt);
  };

  const noonOf = (day: string) => DateTime.fromISO(`${day}T12:00:00Z`);

  const edit = async (checkInId: string, weightKg = 77.3) => {
    const result = await updateAndRerunCheckIn(db, principal(), checkInId, {
      vitals: { weightKg },
      adherenceRating: 4,
    });
    if (!result.ok) throw new Error(result.error.code);
    return result.value.vitalsId;
  };

  it('is not in the future when the check-in is early, so a newer weight is the latest', async () => {
    const { clientId, vitalsId } = await checkInDueIn('Early', 4);
    expect((await recordedAtOf(vitalsId)) <= DateTime.utc()).toBe(true);
    await recordVitals(db, principal(), clientId, { weightKg: 77 });
    expect(await latestWeightKg(db, clientId)).toBe(77);
  });

  it('stays before a newer weight until an edit of the early check-in changes the weight', async () => {
    const { clientId, checkInId } = await checkInDueIn('Early, edited', 4);
    await recordVitals(db, principal(), clientId, { weightKg: 77 });
    await edit(checkInId, 77.2);
    expect(await latestWeightKg(db, clientId)).toBe(77);
    const vitalsId = await edit(checkInId);
    expect(await latestWeightKg(db, clientId)).toBe(77.3);
    expect((await recordedAtOf(vitalsId)) <= DateTime.utc()).toBe(true);
    await recordVitals(db, principal(), clientId, { weightKg: 76.9 });
    expect(await latestWeightKg(db, clientId)).toBe(76.9);
  });

  it('is the due day when the check-in is late, also when it is edited', async () => {
    const { checkInId, vitalsId, scheduledFor } = await checkInDueIn('Late', -10);
    const noon = DateTime.fromISO(`${scheduledFor}T12:00:00`, { zone: 'Asia/Karachi' }).toMillis();
    expect((await recordedAtOf(vitalsId)).toMillis()).toBe(noon);
    const edited = await recordedAtOf(await edit(checkInId));
    expect(edited.toMillis()).toBe(noon);
  });

  it('leaves the due day as the day the verdict is made for', async () => {
    const { checkInId, scheduledFor } = await checkInDueIn('Verdict window', 4);
    const dueDay = noonOf(scheduledFor).toMillis();
    expect(engineInputs.at(-1)).toMatchObject({
      now: dueDay,
      weighIns: [{ t: dueDay, weightKg: 77.2 }],
    });
    await edit(checkInId);
    expect(engineInputs.at(-1)).toMatchObject({
      now: dueDay,
      weighIns: [{ t: dueDay, weightKg: 77.3 }],
    });
  });
});

describe("a re-run replaces the check-in's weigh-in", () => {
  const principal = () => ({
    userId: seeded.coachUserId,
    coachId: seeded.coachId,
    outletId: seeded.outletId,
  });

  const newClient = (name: string) =>
    createClient(db, principal(), {
      name,
      sex: 'M',
      dob: '1994-05-01',
      heightCm: 178,
      activityLevel: 1.55,
    });

  /** A fresh client with two completed weekly check-ins, weighed at 90 and 89.6 kg. */
  const clientWithTwoCheckIns = async (name: string) => {
    const client = await newClient(name);
    const goal = await createGoal(db, principal(), client.id, {
      preset: 'LOSE',
      rate: 'CONSERVATIVE',
      startWeightKg: 90,
      targetWeightKg: 82,
    });
    if (!goal.ok) throw new Error(`goal not created: ${goal.error.code}`);
    const checkInIds: string[] = [];
    for (const weightKg of [90, 89.6]) {
      const result = await completeCheckIn(db, principal(), client.id, {
        vitals: { weightKg },
        adherenceRating: 4,
      });
      if (!result.ok) throw new Error(`check-in not completed: ${result.error.code}`);
      checkInIds.push(result.value.checkInId);
    }
    const lastId = checkInIds[1];
    if (lastId === undefined) throw new Error('second check-in missing');
    return { clientId: client.id, lastId };
  };

  const vitalsOf = (clientId: string) =>
    db.select().from(s.vitals).where(eq(s.vitals.clientId, clientId));

  const linkedVitalsId = async (checkInId: string) => {
    const [row] = await db
      .select({ vitalsId: s.checkIns.vitalsId })
      .from(s.checkIns)
      .where(eq(s.checkIns.id, checkInId));
    if (!row) throw new Error(`check-in ${checkInId} missing`);
    return row.vitalsId;
  };

  const rerun = (checkInId: string, weightKg = 89.2) =>
    updateAndRerunCheckIn(db, principal(), checkInId, {
      vitals: { weightKg },
      adherenceRating: 4,
    });

  it('adds a row that replaces the linked one and leaves the old row as it was', async () => {
    const { clientId, lastId } = await clientWithTwoCheckIns('Re-run Weigh-in');
    const linkedBefore = await linkedVitalsId(lastId);
    const oldRow = (await vitalsOf(clientId)).find((row) => row.id === linkedBefore);
    expect(oldRow?.weightKg).toBe(89.6);

    const result = await rerun(lastId);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.value.vitalsId).not.toBe(linkedBefore);
    expect(await linkedVitalsId(lastId)).toBe(result.value.vitalsId);
    const rows = await vitalsOf(clientId);
    expect(rows).toHaveLength(3);
    expect(rows.find((row) => row.id === result.value.vitalsId)).toMatchObject({
      weightKg: 89.2,
      replacesId: linkedBefore,
    });
    expect(rows.find((row) => row.id === linkedBefore)).toEqual(oldRow);
  });

  it('leaves the check-in on its old row, with no new row, when a later step fails (one transaction)', async () => {
    const { clientId, lastId } = await clientWithTwoCheckIns('Re-run Later Failure');
    const linkedBefore = await linkedVitalsId(lastId);
    const rowsBefore = await vitalsOf(clientId);

    engineFailure.next = true;
    await expect(rerun(lastId)).rejects.toThrow('engine failure (test)');

    expect(await linkedVitalsId(lastId)).toBe(linkedBefore);
    expect(await vitalsOf(clientId)).toEqual(rowsBefore);
  });

  it('lists the week once, with the new weight', async () => {
    const { clientId, lastId } = await clientWithTwoCheckIns('Re-run Vitals List');

    const result = await rerun(lastId);
    expect(result.ok).toBe(true);

    expect((await listVitals(db, clientId)).map((row) => row.weightKg)).toEqual([89.2, 90]);
  });

  it('replaces the newest row on a second re-run', async () => {
    const { clientId, lastId } = await clientWithTwoCheckIns('Re-run Twice');
    const first = await rerun(lastId);
    if (!first.ok) throw new Error(first.error.code);

    const second = await rerun(lastId, 88.9);
    expect(second.ok).toBe(true);
    if (!second.ok) return;

    expect(await linkedVitalsId(lastId)).toBe(second.value.vitalsId);
    const rows = await vitalsOf(clientId);
    expect(rows.find((row) => row.id === second.value.vitalsId)?.replacesId).toBe(
      first.value.vitalsId,
    );
    expect((await listVitals(db, clientId)).map((row) => row.weightKg)).toEqual([88.9, 90]);
  });

  it('gives the engine the week once', async () => {
    const { lastId } = await clientWithTwoCheckIns('Re-run Engine Input');
    engineInputs.length = 0;

    const result = await rerun(lastId);
    expect(result.ok).toBe(true);

    expect(engineInputs).toHaveLength(1);
    const weighIns = [...(engineInputs[0]?.weighIns ?? [])].sort((a, b) => a.t - b.t);
    expect(weighIns.map((w) => w.weightKg)).toEqual([90, 89.2]);
  });

  it('shows the week once in the progress series', async () => {
    const { clientId, lastId } = await clientWithTwoCheckIns('Re-run Progress Series');

    const result = await rerun(lastId);
    expect(result.ok).toBe(true);

    const series = await getProgressSeries(db, clientId);
    const weighed = series?.events.flatMap((event) =>
      event.kind !== 'PLAN_PUBLISHED' && event.weightKg !== null
        ? [[event.kind, event.weightKg]]
        : [],
    );
    expect(weighed).toEqual([
      ['CHECK_IN', 90],
      ['CHECK_IN', 89.2],
    ]);
  });

  it('records and links a weigh-in when the check-in has none', async () => {
    const { clientId, lastId } = await clientWithTwoCheckIns('Re-run Unlinked');
    await db.update(s.checkIns).set({ vitalsId: null }).where(eq(s.checkIns.id, lastId));

    const result = await rerun(lastId);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.value.vitalsId).not.toBeNull();
    expect(await linkedVitalsId(lastId)).toBe(result.value.vitalsId);
    const rows = await vitalsOf(clientId);
    expect(rows).toHaveLength(3);
    expect(rows.find((row) => row.id === result.value.vitalsId)).toMatchObject({
      weightKg: 89.2,
      replacesId: null,
    });
  });

  it('keeps a weight saved by someone else when the edit leaves the weight out (issue 860)', async () => {
    const { clientId, lastId } = await clientWithTwoCheckIns('Re-run Without Weight');
    const colleague = await rerun(lastId, 90.4);
    if (!colleague.ok) throw new Error(colleague.error.code);
    const [theirs] = (await vitalsOf(clientId)).filter(({ id }) => id === colleague.value.vitalsId);
    engineInputs.length = 0;

    for (let send = 0; send < 2; send += 1) {
      const edited = await updateAndRerunCheckIn(db, principal(), lastId, {
        vitals: {},
        adherenceRating: 4,
        coachNotes: 'Slept badly',
      });
      if (!edited.ok) throw new Error(edited.error.code);
      expect(edited.value.vitalsId).toBe(await linkedVitalsId(lastId));
    }

    const linkedId = await linkedVitalsId(lastId);
    expect((await vitalsOf(clientId)).find(({ id }) => id === linkedId)).toMatchObject({
      weightKg: 90.4,
      recordedAt: theirs?.recordedAt,
    });
    expect((await listVitals(db, clientId)).map((row) => row.weightKg)).toEqual([90.4, 90]);
    expect(engineInputs.map((input) => input.weightKg)).toEqual([90.4, 90.4]);
  });

  it('asks for the weight, and writes nothing, when the check-in holds none', async () => {
    const { clientId, lastId } = await clientWithTwoCheckIns('Re-run No Weight At All');
    await db.update(s.checkIns).set({ vitalsId: null }).where(eq(s.checkIns.id, lastId));
    const before = await vitalsOf(clientId);

    const result = await updateAndRerunCheckIn(db, principal(), lastId, {
      vitals: { waistCm: 90 },
      adherenceRating: 4,
    });

    expect(result).toEqual({ ok: false, error: { code: 'WEIGHT_REQUIRED' } });
    expect(await vitalsOf(clientId)).toEqual(before);
  });
});

describe('the attention reasons after an edit (issue 823)', () => {
  const principal = () => ({
    userId: seeded.coachUserId,
    coachId: seeded.coachId,
    outletId: seeded.outletId,
  });
  const NORMAL = { weightKg: 80, bpSystolic: 120, bpDiastolic: 80 };
  const CRISIS = { weightKg: 80, bpSystolic: 185, bpDiastolic: 95 };

  const clientWith = async (...weeks: CompleteCheckInInput['vitals'][]) => {
    const client = await createClient(db, principal(), {
      name: 'Attention after an edit',
      sex: 'F',
      dob: '1990-01-01',
      heightCm: 165,
      activityLevel: 1.55,
    });
    const goal = await createGoal(db, principal(), client.id, {
      preset: 'LOSE',
      rate: 'STANDARD',
      startWeightKg: 80,
      targetWeightKg: 70,
    });
    if (!goal.ok) throw new Error(goal.error.code);
    const ids: string[] = [];
    for (const vitals of weeks) {
      const done = await completeCheckIn(db, principal(), client.id, {
        vitals,
        adherenceRating: 4,
      });
      if (!done.ok) throw new Error(done.error.code);
      ids.push(done.value.checkInId);
    }
    const [older, newer] = ids;
    if (older === undefined || newer === undefined) throw new Error('two check-ins are needed');
    return { clientId: client.id, older, newer };
  };

  const attentionOf = async (clientId: string) => {
    const [row] = await db
      .select()
      .from(s.clientAttention)
      .where(eq(s.clientAttention.clientId, clientId));
    return row;
  };

  const edit = async (checkInId: string, vitals: CompleteCheckInInput['vitals']) => {
    const result = await updateAndRerunCheckIn(db, principal(), checkInId, {
      vitals,
      adherenceRating: 4,
    });
    if (!result.ok) throw new Error(result.error.code);
    return result.value.verdict.type;
  };

  it('keeps the red flag of a newer check-in when an older one is edited, also when sent twice', async () => {
    const { clientId, older } = await clientWith(NORMAL, CRISIS);
    const before = await attentionOf(clientId);
    expect(before).toMatchObject({ score: 100, reasons: [{ code: 'RED_FLAG' }] });

    expect(await edit(older, NORMAL)).not.toBe('REFER_REVIEW');
    expect(await edit(older, NORMAL)).not.toBe('REFER_REVIEW');

    expect(await attentionOf(clientId)).toEqual(before);
  });

  it('adds no red flag that the newest check-in does not have', async () => {
    const { clientId, older } = await clientWith(NORMAL, NORMAL);
    const before = await attentionOf(clientId);

    expect(await edit(older, CRISIS)).toBe('REFER_REVIEW');

    expect(await attentionOf(clientId)).toEqual(before);
  });

  it('follows an edit of the newest check-in, both ways', async () => {
    const { clientId, newer } = await clientWith(NORMAL, NORMAL);
    await clientWith(NORMAL, NORMAL);
    await edit(newer, CRISIS);
    expect(await attentionOf(clientId)).toMatchObject({
      score: 100,
      reasons: [{ code: 'RED_FLAG' }],
    });
    await edit(newer, NORMAL);
    expect(await attentionOf(clientId)).toMatchObject({ score: 0, reasons: [] });
  });

  it('takes the check-in completed last as the newest, whatever day it was due', async () => {
    const { clientId, older } = await clientWith(NORMAL, CRISIS);
    await db.update(s.checkIns).set({ scheduledFor: '2027-12-01' }).where(eq(s.checkIns.id, older));
    const before = await attentionOf(clientId);

    await edit(older, NORMAL);

    expect(await attentionOf(clientId)).toEqual(before);
  });
});
