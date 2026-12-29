import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { and, count, eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { beforeAll, describe, expect, it, onTestFinished, vi } from 'vitest';
import { NARRATE_MAX_MS } from '@gymos/ai';
import { schema as s, seed, type Db } from '@gymos/db';
import { tenantManifestSchema } from '../tenancy';
import { putProfile } from './dietary';
import { gramsMacros } from './plan-ops';
import {
  diffPlanItems,
  generatePlan,
  getPlanWithItems,
  patchPlan,
  pdfMeals,
  planDrift,
  planMeals,
  publishPlan,
  regenerateMeal,
  replaceMeals,
} from './plans';

const migrationsFolder = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../db/migrations',
);
const manifestPath = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../../infra/tenants/pilot.json',
);

let db: Db;
let seeded: Awaited<ReturnType<typeof seed>>;
const sql: string[] = [];

beforeAll(async () => {
  const pglite = drizzle(new PGlite(), {
    schema: s,
    logger: { logQuery: (query) => void sql.push(query) },
  });
  await migrate(pglite, { migrationsFolder });
  db = pglite as unknown as Db;
  seeded = await seed(db, {});
});

describe('publishPlan', () => {
  it('refuses a NEEDS_REVIEW plan with no items and leaves its status (B2)', async () => {
    const [plan] = await db
      .insert(s.mealPlans)
      .values({
        clientId: seeded.demoClientId,
        coachId: seeded.coachId,
        outletId: seeded.outletId,
        version: 1,
        status: 'NEEDS_REVIEW',
        targets: { kcal: 2000, proteinG: 150, fatG: 70, carbsG: 200, fiberG: 30 },
      })
      .returning();
    if (!plan) throw new Error('plan insert failed');

    const result = await publishPlan(
      db,
      { userId: seeded.coachUserId, coachId: seeded.coachId },
      plan.id,
      { reviewed: true, acknowledgeDrift: true },
      { kcalTolerancePct: 5, macroTolerancePct: 10 },
    );

    expect(result).toEqual({ ok: false, error: { code: 'PLAN_EMPTY' } });
    const [after] = await db
      .select({ status: s.mealPlans.status })
      .from(s.mealPlans)
      .where(eq(s.mealPlans.id, plan.id));
    expect(after?.status).toBe('NEEDS_REVIEW');
  });
});

describe('generatePlan weight', () => {
  const principal = () => ({
    userId: seeded.coachUserId,
    coachId: seeded.coachId,
    outletId: seeded.outletId,
  });

  /** An active client with an active goal; returns its id. */
  const newClient = async (name: string) => {
    const outletId = seeded.outletId;
    const [client] = await db
      .insert(s.clients)
      .values({ outletId, name, sex: 'M', dob: '1990-01-01', heightCm: 178, activityLevel: 1.55 })
      .returning();
    if (!client) throw new Error('client insert failed');
    await db.insert(s.clientGoals).values({
      clientId: client.id,
      outletId,
      preset: 'LOSE',
      rate: 'STANDARD',
      startDate: '2026-10-01',
      startWeightKg: 85,
      expectedWeeklyDeltaKg: -0.5,
    });
    return client.id;
  };

  /** Records a reading for the client; returns its id. */
  const weigh = async (clientId: string, kg: number, at: string, replacesId: string | null) => {
    const [row] = await db
      .insert(s.vitals)
      .values({
        clientId,
        outletId: seeded.outletId,
        recordedAt: at,
        recordedBy: seeded.coachUserId,
        weightKg: kg,
        replacesId,
      })
      .returning();
    if (!row) throw new Error('vitals insert failed');
    return row.id;
  };

  const targetsOf = async (clientId: string) => {
    const manifest = tenantManifestSchema.parse(JSON.parse(readFileSync(manifestPath, 'utf8')));
    const result = await generatePlan(db, principal(), manifest, clientId, {
      kind: 'INITIAL',
      ai: { mode: 'fallback', verbosity: 'terse' },
    });
    if (!result.ok) throw new Error(JSON.stringify(result.error));
    return result.value.plan.targets;
  };

  it('computes targets from a reading that nothing replaces', async () => {
    const plain = await newClient('Plan Weight Plain');
    await weigh(plain, 79, '2026-11-01T12:00:00Z', null);
    // The latest reading by time (100 kg) is replaced by an earlier-dated 79 kg row.
    const replaced = await newClient('Plan Weight Replaced');
    const latest = await weigh(replaced, 100, '2026-11-02T12:00:00Z', null);
    await weigh(replaced, 79, '2026-11-01T12:00:00Z', latest);
    expect(await targetsOf(replaced)).toEqual(await targetsOf(plain));
  });

  it("stores the goal's weekly change with the plan, so a later goal edit does not change it", async () => {
    const clientId = await newClient('Plan Goal Snapshot');
    await targetsOf(clientId);
    await db
      .update(s.clientGoals)
      .set({ preset: 'GAIN', expectedWeeklyDeltaKg: 0.25 })
      .where(eq(s.clientGoals.clientId, clientId));
    const [generation] = await db
      .select({ inputs: s.planGenerations.inputs })
      .from(s.planGenerations)
      .where(eq(s.planGenerations.clientId, clientId));
    expect(generation?.inputs).toMatchObject({
      preset: 'LOSE',
      rate: 'STANDARD',
      expectedWeeklyDeltaKg: -0.5,
    });
  });
});

describe('planMeals', () => {
  it("gives each meal of the pattern its share and about N kcal of the plan's energy", () => {
    expect(planMeals({ mealCount: 4, targets: { kcal: 2000 } })).toEqual([
      { mealIndex: 0, mealSlot: 'breakfast', share: 0.25, aboutKcal: 500 },
      { mealIndex: 1, mealSlot: 'lunch', share: 0.35, aboutKcal: 700 },
      { mealIndex: 2, mealSlot: 'snack', share: 0.12, aboutKcal: 240 },
      { mealIndex: 3, mealSlot: 'dinner', share: 0.28, aboutKcal: 560 },
    ]);
  });

  it('has no meals for a plan without a generation', () => {
    expect(planMeals({ mealCount: null, targets: { kcal: 2000 } })).toEqual([]);
  });
});

describe('planDrift', () => {
  const plan = {
    targets: { kcal: 2000, proteinG: 150, fatG: 60, carbsG: 200, fiberG: 30 },
    mealCount: 3 as const,
  };
  // Breakfast 560, lunch 940, dinner 500 kcal at 2000.
  const item = (
    day: number,
    mealIndex: number,
    kcal: number,
    macros: Partial<s.ItemMacros> = {},
  ) => ({
    day,
    mealIndex,
    mealSlot: (['breakfast', 'lunch', 'dinner'] as const)[mealIndex] ?? 'dinner',
    // Macros at the same share of the targets as the kcal, so only a test that moves one is off.
    macros: {
      kcal,
      proteinG: (150 * kcal) / 2000,
      fatG: (60 * kcal) / 2000,
      carbsG: (200 * kcal) / 2000,
      ...macros,
    },
  });

  it("checks each option against its meal's share with the tenant's kcal tolerance", () => {
    const drift = planDrift(
      plan,
      [
        item(1, 0, 560),
        item(2, 0, 600), // +7%, out of 5
        item(1, 1, 940),
        item(1, 2, 475), // -5%, on the edge
        item(1, 2, 0),
      ],
      { kcalTolerancePct: 5, macroTolerancePct: 10 },
      new Map([['0:2', 3.5]]),
    );
    expect(drift.options.map((o) => [o.mealIndex, o.option, o.inRange, o.offPct])).toEqual([
      [0, 1, true, 0],
      [0, 2, false, 7],
      [1, 1, true, 0],
      [2, 1, true, -5],
    ]);
    expect(drift.options[1]).toMatchObject({ aboutKcal: 560, kcal: 600, fiberG: 3.5 });
    expect(drift.optionsInRange).toBe(3);
    // A wider tolerance takes +7% in.
    expect(
      planDrift(plan, [item(1, 0, 600)], { kcalTolerancePct: 8, macroTolerancePct: 10 }).options[0]
        ?.inRange,
    ).toBe(true);
  });

  it("measures a snack against the engine's snack shape, and lunch against the rest (S06 part 8)", () => {
    // 4 meals at 2000 kcal: the snack is 240 kcal at 14% protein, 29% fat, 57% carbs (8.4 g P,
    // 7.7 g F, 34.2 g C), not the day's split (18 g P, 7.2 g F, 24 g C at its 12% share).
    const fourMeals = { ...plan, mealCount: 4 as const };
    const snack = (macros: Partial<s.ItemMacros>) => ({
      day: 1,
      mealIndex: 2,
      mealSlot: 'snack' as const,
      macros: { kcal: 240, proteinG: 8.4, fatG: 7.7, carbsG: 34.2, ...macros },
    });
    const tol = { kcalTolerancePct: 5, macroTolerancePct: 10 };
    const inRange = (items: Parameters<typeof planDrift>[1]) =>
      planDrift(fourMeals, items, tol).options.find((o) => o.mealIndex === 2)?.inRange;
    expect(inRange([snack({})])).toBe(true);
    expect(inRange([snack({ proteinG: 18, fatG: 7.2, carbsG: 24 })])).toBe(false);
    // Lunch (share 0.35) carries the protein the snack doesn't: 150 - 8.4 over 0.88 of the day.
    const lunchProtein = ((150 - 8.4) * 0.35) / 0.88;
    const lunch = planDrift(
      fourMeals,
      [
        {
          day: 1,
          mealIndex: 1,
          mealSlot: 'lunch',
          macros: {
            kcal: 700,
            proteinG: lunchProtein,
            fatG: ((60 - (240 * 0.29) / 9) * 0.35) / 0.88,
            carbsG: ((200 - (240 * 0.57) / 4) * 0.35) / 0.88,
          },
        },
      ],
      tol,
    ).options.find((o) => o.mealIndex === 1);
    expect(lunch?.inRange).toBe(true);
  });

  it('puts an option out of range when a macro is off its share, though kcal is on', () => {
    // Breakfast share 0.28: protein target 150 g -> 42 g; option 1 is far under, option 2's fat is far over.
    const drift = planDrift(
      plan,
      [item(1, 0, 560, { proteinG: 10 }), item(2, 0, 560, { proteinG: 42, fatG: 99 })],
      { kcalTolerancePct: 5, macroTolerancePct: 10 },
    );
    expect(
      drift.options.filter((o) => o.mealIndex === 0).map((o) => [o.option, o.offPct, o.inRange]),
    ).toEqual([
      [1, 0, false],
      [2, 0, false],
    ]);
  });

  it('shows a meal with no option as one empty option that is never in range', () => {
    const drift = planDrift(plan, [item(1, 0, 560)], {
      kcalTolerancePct: 5,
      macroTolerancePct: 10,
    });
    expect(drift.options.filter((o) => o.empty).map((o) => [o.mealIndex, o.option])).toEqual([
      [1, 1],
      [2, 1],
    ]);
    expect(drift.options[1]).toMatchObject({ offPct: null, inRange: false, kcal: 0 });
  });

  it("can't check a plan without a generation, so no option is in range", () => {
    const drift = planDrift({ ...plan, mealCount: null }, [item(1, 0, 560)], {
      kcalTolerancePct: 5,
      macroTolerancePct: 10,
    });
    expect(drift.options).toHaveLength(1);
    expect(drift.options[0]).toMatchObject({ aboutKcal: null, offPct: null, inRange: false });
  });
});

describe('pdfMeals', () => {
  const row = (day: number, mealIndex: number, slot: string, position: number, food: string) =>
    ({
      day,
      mealIndex,
      mealSlot: slot,
      position,
      amount: 1.5,
      unit: { name: 'cup' },
      foodName: food,
    }) as unknown as Parameters<typeof pdfMeals>[0][number];

  it('prints every option of every meal, snacks included, and titles only a meal with several', () => {
    const meals = pdfMeals(
      [
        row(1, 0, 'breakfast', 0, 'Egg'),
        row(2, 0, 'breakfast', 0, 'Oats'),
        row(3, 0, 'breakfast', 0, 'Poha'),
        row(1, 1, 'snack', 0, 'Apple'),
        row(1, 2, 'dinner', 1, 'Rice'),
        row(1, 2, 'dinner', 0, 'Chicken'),
        row(1, 3, 'snack', 0, 'Nuts'),
      ],
      null,
    );
    expect(meals.map((m) => m.name)).toEqual([
      'Breakfast',
      'Morning snack',
      'Dinner',
      'Afternoon snack',
    ]);
    expect(meals[0]?.options).toEqual([
      { title: 'Option 1', items: [{ amount: '1½\u00a0cups', food: 'Egg' }] },
      { title: 'Option 2', items: [{ amount: '1½\u00a0cups', food: 'Oats' }] },
      { title: 'Option 3', items: [{ amount: '1½\u00a0cups', food: 'Poha' }] },
    ]);
    expect(meals[2]?.options).toEqual([
      {
        title: '',
        items: [
          { amount: '1½\u00a0cups', food: 'Chicken' },
          { amount: '1½\u00a0cups', food: 'Rice' },
        ],
      },
    ]);
  });

  it('keeps a meal of the pattern that has no food, with no option', () => {
    const meals = pdfMeals([row(1, 0, 'breakfast', 0, 'Egg')], 3);
    expect(meals.map((m) => [m.name, m.options.length])).toEqual([
      ['Breakfast', 1],
      ['Lunch', 0],
      ['Dinner', 0],
    ]);
  });
});

describe('the names of snacks in pdfMeals', () => {
  const snack = (mealIndex: number) =>
    ({
      day: 1,
      mealIndex,
      mealSlot: 'snack',
      position: 0,
      amount: 1,
      unit: { name: 'piece' },
      foodName: 'Apple',
    }) as unknown as Parameters<typeof pdfMeals>[0][number];

  it.each([
    [4, [2], ['Breakfast', 'Lunch', 'Snack', 'Dinner']],
    [5, [1, 3], ['Breakfast', 'Morning snack', 'Lunch', 'Afternoon snack', 'Dinner']],
    [5, [3], ['Breakfast', 'Morning snack', 'Lunch', 'Afternoon snack', 'Dinner']],
    [null, [2], ['Snack']],
    [null, [1, 3, 5], ['Snack 1', 'Snack 2', 'Snack 3']],
  ] as const)('of a plan of %s meals with snacks at %j: %j', (mealCount, places, names) => {
    expect(pdfMeals(places.map(snack), mealCount).map((m) => m.name)).toEqual(names);
  });
});

describe('diffPlanItems', () => {
  const CUP = { name: 'cup', grams: 50, step: 0.25, max: null, maxGrams: null };
  const row = (day: number, mealIndex: number, foodId: string, grams: number) =>
    ({
      day,
      mealIndex,
      mealSlot: 'lunch',
      foodId,
      portionGrams: grams,
      macros: { kcal: grams, proteinG: 0, fatG: 0, carbsG: 0 },
      unit: { ...CUP, name: `cup of ${foodId}` },
      amount: grams / CUP.grams,
    }) as unknown as Parameters<typeof diffPlanItems>[0][number];

  it('speaks options: the same food in another option is an add and a remove', () => {
    const entries = diffPlanItems(
      [row(1, 1, 'a', 100), row(1, 1, 'b', 100)],
      [row(1, 1, 'a', 150), row(2, 1, 'b', 100)],
      new Map([
        ['a', 'A'],
        ['b', 'B'],
      ]),
    );
    expect(entries.map((e) => [e.mealIndex, e.option, e.foodName, e.kind])).toEqual([
      [1, 1, 'A', 'portion'],
      [1, 1, 'B', 'removed'],
      [1, 2, 'B', 'added'],
    ]);
  });

  it("gives the food's unit, and the amount on each side the change has", () => {
    const entries = diffPlanItems(
      [row(1, 1, 'a', 100), row(1, 1, 'b', 25)],
      [row(1, 1, 'a', 150), row(1, 1, 'c', 200)],
      new Map(),
    );
    expect(entries.map((e) => [e.kind, e.unit.name, e.fromAmount, e.toAmount])).toEqual([
      ['portion', 'cup of a', 2, 3],
      ['removed', 'cup of b', 0.5, undefined],
      ['added', 'cup of c', undefined, 4],
    ]);
  });
});

describe('diffPlanItems when snacks moved', () => {
  const snack = (mealIndex: number, foodId: string, grams = 100) =>
    ({
      day: 1,
      mealIndex,
      mealSlot: 'snack',
      foodId,
      portionGrams: grams,
      macros: { kcal: grams, proteinG: 0, fatG: 0, carbsG: 0 },
    }) as unknown as Parameters<typeof diffPlanItems>[0][number];
  const changes = (
    ...sides: [Parameters<typeof diffPlanItems>[0], Parameters<typeof diffPlanItems>[1]]
  ) => diffPlanItems(...sides, new Map()).map((e) => [e.mealIndex, e.foodId, e.kind]);

  it('gives a changed amount at the place the snack has now', () => {
    expect(changes([snack(2, 'a')], [snack(1, 'a', 60), snack(3, 'b')])).toEqual([
      [1, 'a', 'portion'],
      [3, 'b', 'added'],
    ]);
  });

  it('follows the snack that stayed, and the one that moved when a new one came', () => {
    const two = [snack(1, 'a'), snack(3, 'b')];
    expect(changes(two, [snack(2, 'b')])).toEqual([[1, 'a', 'removed']]);
    expect(changes(two, [snack(1, 'b'), snack(3, 'c')])).toEqual([
      [3, 'a', 'removed'],
      [3, 'c', 'added'],
    ]);
  });

  it('keeps the order of snacks that share no food', () => {
    expect(changes([snack(1, 'a'), snack(3, 'b')], [snack(1, 'c'), snack(3, 'd')])).toEqual([
      [1, 'a', 'removed'],
      [1, 'c', 'added'],
      [3, 'b', 'removed'],
      [3, 'd', 'added'],
    ]);
  });
});

describe('plan options', () => {
  const principal = () => ({
    userId: seeded.coachUserId,
    coachId: seeded.coachId,
    outletId: seeded.outletId,
  });
  const manifest = () => tenantManifestSchema.parse(JSON.parse(readFileSync(manifestPath, 'utf8')));
  const ai = { mode: 'fallback' as const, verbosity: 'terse' as const };

  const newClient = async (name: string) => {
    const [client] = await db
      .insert(s.clients)
      .values({
        outletId: seeded.outletId,
        name,
        sex: 'M',
        dob: '1990-01-01',
        heightCm: 178,
        activityLevel: 1.55,
      })
      .returning();
    if (!client) throw new Error('client insert failed');
    await db.insert(s.clientGoals).values({
      clientId: client.id,
      outletId: seeded.outletId,
      preset: 'MAINTAIN',
      rate: 'STANDARD',
      startDate: '2026-10-01',
      startWeightKg: 80,
      expectedWeeklyDeltaKg: 0,
    });
    return client.id;
  };

  it('uses the weight saved last when two are for the same moment', async () => {
    const first = { weightKg: 90, createdAt: '2026-12-09T08:00:00Z' };
    const second = { weightKg: 60, createdAt: '2026-12-09T09:00:00Z' };
    const kcalFor = async (name: string, rows: (typeof first)[]) => {
      const clientId = await newClient(name);
      for (const row of rows)
        await db.insert(s.vitals).values({
          ...row,
          clientId,
          outletId: seeded.outletId,
          recordedBy: seeded.coachUserId,
          recordedAt: '2026-12-08T07:00:00Z',
        });
      const result = await generatePlan(db, principal(), manifest(), clientId, {
        kind: 'INITIAL',
        ai,
      });
      if (!result.ok) throw new Error(result.error.code);
      const [plan] = await db
        .select({ targets: s.mealPlans.targets })
        .from(s.mealPlans)
        .where(eq(s.mealPlans.clientId, clientId));
      return plan?.targets.kcal;
    };
    const onlySecond = await kcalFor('Only the second weight', [second]);
    expect(onlySecond).toBeGreaterThan(0);
    expect(await kcalFor('First, second', [first, second])).toBe(onlySecond);
    expect(await kcalFor('Second, first', [second, first])).toBe(onlySecond);
  });

  const generate = async (mealCount: 3 | 4 | 5, title?: string) => {
    const result = await generatePlan(
      db,
      principal(),
      manifest(),
      await newClient(`Opt ${mealCount}${title ?? ''}`),
      {
        kind: 'INITIAL',
        mealCount,
        ai,
        ...(title === undefined ? {} : { title }),
      },
    );
    if (!result.ok) throw new Error(JSON.stringify(result.error));
    return result.value;
  };

  describe('reads the client again before a plan is stored', () => {
    const beforeStoring = (change: () => Promise<unknown>) => {
      const original = db.transaction.bind(db);
      const spy = vi
        .spyOn(db, 'transaction')
        .mockImplementationOnce((run, config) => original(run, config))
        .mockImplementationOnce(async (run, config) => {
          spy.mockRestore();
          await change();
          return original(run, config);
        });
      onTestFinished(() => {
        spy.mockRestore();
      });
    };
    const flag = (clientId: string) =>
      db
        .update(s.clients)
        .set({ medicalFlags: { pregnant: true } })
        .where(eq(s.clients.id, clientId));
    const restrict = (clientId: string) =>
      putProfile(db, principal(), clientId, [{ type: 'MEDICAL', code: 'allergen:sesame' }]);
    const reason = { override: { reason: 'Cleared by a doctor' } };
    const statusOf = async (clientId: string) =>
      (
        await db
          .select({ status: s.planGenerations.status })
          .from(s.planGenerations)
          .where(eq(s.planGenerations.clientId, clientId))
      ).map((g) => g.status);

    it.each([
      ['the client', flag, 'PREGNANCY'],
      ['the food rules', restrict, 'MEDICAL_RESTRICTION'],
    ])('for a whole new plan: %s', async (_what, change, needed) => {
      const clientId = await newClient('Read again');
      beforeStoring(() => change(clientId));
      expect(
        await generatePlan(db, principal(), manifest(), clientId, { kind: 'INITIAL', ai }),
      ).toEqual({ ok: false, error: { code: 'BLOCKED_REQUIRES_OVERRIDE', reasons: [needed] } });
      expect(await db.$count(s.mealPlans, eq(s.mealPlans.clientId, clientId))).toBe(0);
      expect(await statusOf(clientId)).toEqual(['FAILED']);
    });

    it.each([
      ['the client', flag, 'PREGNANCY'],
      ['the food rules', restrict, 'MEDICAL_RESTRICTION'],
    ])('for new meals: %s', async (_what, change, needed) => {
      const { plan, items } = await generate(3);
      beforeStoring(() => change(plan.clientId));
      expect(
        await replaceMeals(db, principal(), manifest(), plan.id, {
          ai,
          expectedGenerationId: plan.generationId,
        }),
      ).toEqual({ ok: false, error: { code: 'BLOCKED_REQUIRES_OVERRIDE', reasons: [needed] } });
      expect((await getPlanWithItems(db, plan.id))?.items).toEqual(items);
      expect((await statusOf(plan.clientId)).sort()).toEqual(['FAILED', 'SUCCEEDED']);
    });

    it('stores both when a reason was given', async () => {
      const clientId = await newClient('Read again, with a reason');
      beforeStoring(() => flag(clientId));
      const made = await generatePlan(db, principal(), manifest(), clientId, {
        kind: 'INITIAL',
        ai,
        ...reason,
      });
      if (!made.ok) throw new Error(JSON.stringify(made.error));
      await db.update(s.clients).set({ medicalFlags: null }).where(eq(s.clients.id, clientId));
      beforeStoring(() => flag(clientId));
      const replaced = await replaceMeals(db, principal(), manifest(), made.value.plan.id, {
        ai,
        expectedGenerationId: made.value.plan.generationId,
        ...reason,
      });
      expect(replaced.ok).toBe(true);
    });

    it('still refuses changed food rules that need no reason', async () => {
      const clientId = await newClient('Read again, food rules');
      beforeStoring(() => putProfile(db, principal(), clientId, []));
      expect(
        await generatePlan(db, principal(), manifest(), clientId, { kind: 'INITIAL', ai }),
      ).toEqual({ ok: false, error: { code: 'FOOD_RULES_CHANGED' } });
    });
  });

  describe.each([
    ['one meal made again', 1],
    ['an added option', 3],
  ])('asks for a reason: %s', (_what, option) => {
    const reason = { reason: 'Seen by a doctor' };
    const make = (planId: string, override?: { reason: string }) =>
      option === 1
        ? regenerateMeal(
            db,
            principal(),
            manifest(),
            ai,
            planId,
            option,
            0,
            undefined,
            undefined,
            undefined,
            override,
          )
        : patchPlan(
            db,
            principal(),
            planId,
            [{ op: 'add-option', mealIndex: 0, ...(override ? { override } : {}) }],
            { manifest: manifest(), ai },
          );
    const flag = (clientId: string) =>
      db
        .update(s.clients)
        .set({ medicalFlags: { pregnant: true } })
        .where(eq(s.clients.id, clientId));
    const restrict = (clientId: string) =>
      putProfile(db, principal(), clientId, [{ type: 'MEDICAL', code: 'allergen:sesame' }]);
    const blocked = (needed: string) => ({
      ok: false,
      error: { code: 'BLOCKED_REQUIRES_OVERRIDE', reasons: [needed] },
    });
    const whenStoring = (change: () => Promise<unknown>) => {
      const original = db.transaction.bind(db);
      const spy = vi.spyOn(db, 'transaction').mockImplementationOnce(async (run, config) => {
        spy.mockRestore();
        await change();
        return original(run, config);
      });
      onTestFinished(() => {
        spy.mockRestore();
      });
    };

    it('each time, before the planner starts, and keeps it in the audit log', async () => {
      const { plan, items } = await generate(3);
      await flag(plan.clientId);
      const poolReads = () => sql.filter((query) => query.includes('"allergen_tags"')).length;
      const before = poolReads();
      expect(await make(plan.id)).toEqual(blocked('PREGNANCY'));
      expect(poolReads()).toBe(before);
      expect((await getPlanWithItems(db, plan.id))?.items).toEqual(items);

      expect((await make(plan.id, reason)).ok).toBe(true);
      expect(poolReads()).toBeGreaterThan(before);
      const entries = await db
        .select({ after: s.auditLog.after })
        .from(s.auditLog)
        .where(
          and(eq(s.auditLog.resourceId, plan.id), eq(s.auditLog.action, 'plan.regenerate_meal')),
        );
      expect(entries).toMatchObject([
        {
          after: {
            day: option,
            mealIndex: 0,
            override: { byUserId: seeded.coachUserId, reason: reason.reason },
          },
        },
      ]);
      if (option === 1) expect(await make(plan.id)).toEqual(blocked('PREGNANCY'));
    });

    it.each([
      ['the client', flag, 'PREGNANCY'],
      ['the food rules', restrict, 'MEDICAL_RESTRICTION'],
    ])('again when it is stored: %s', async (_changed, change, needed) => {
      const { plan, items } = await generate(3);
      whenStoring(() => change(plan.clientId));
      expect(await make(plan.id)).toEqual(blocked(needed));
      expect((await getPlanWithItems(db, plan.id))?.items).toEqual(items);
    });

    it('not when the client needs none', async () => {
      const { plan } = await generate(3);
      expect((await make(plan.id)).ok).toBe(true);
    });
  });

  const optionsOf = (items: readonly { day: number; mealIndex: number }[], mealIndex: number) =>
    [...new Set(items.filter((i) => i.mealIndex === mealIndex).map((i) => i.day))].sort();

  it('generate writes two options per meal, the meal shares, and the plan name', async () => {
    const plan = await generate(4, '  Cut phase  ');
    expect(plan.plan.title).toBe('Cut phase');
    expect(plan.plan.mealCount).toBe(4);
    expect(plan.meals.map((m) => m.mealIndex)).toEqual([0, 1, 2, 3]);
    for (const meal of plan.meals) expect(optionsOf(plan.items, meal.mealIndex)).toEqual([1, 2]);
    expect(Math.max(...plan.items.map((i) => i.day))).toBe(2);
    expect(plan.items.every((i) => i.mealName.length > 0)).toBe(true);
  });

  it('refuses to publish while an option is out of range, naming it; the acknowledgement lets it through', async () => {
    const plan = await generate(3);
    const first = plan.items.find((i) => i.mealIndex === 0 && i.day === 2);
    if (!first) throw new Error('no option 2');
    await db
      .update(s.mealPlanItems)
      .set({ macros: { ...first.macros, kcal: 100_000 } })
      .where(eq(s.mealPlanItems.id, first.id));

    const tolerances = { kcalTolerancePct: 5, macroTolerancePct: 10 };
    const refused = await publishPlan(
      db,
      principal(),
      plan.plan.id,
      { reviewed: true },
      tolerances,
    );
    expect(refused.ok).toBe(false);
    if (refused.ok || refused.error.code !== 'DRIFT_ACK_REQUIRED')
      throw new Error('expected drift');
    expect(refused.error.options).toContainEqual({ mealIndex: 0, option: 2 });
    expect(refused.error.kcalTolerancePct).toBe(5);

    const published = await publishPlan(
      db,
      principal(),
      plan.plan.id,
      { reviewed: true, acknowledgeDrift: true },
      tolerances,
    );
    expect(published.ok).toBe(true);
  });

  it('asks for the acknowledgement when a meal has no option left', async () => {
    const plan = await generate(3);
    await db
      .delete(s.mealPlanItems)
      .where(and(eq(s.mealPlanItems.planId, plan.plan.id), eq(s.mealPlanItems.mealIndex, 2)));
    const refused = await publishPlan(
      db,
      principal(),
      plan.plan.id,
      { reviewed: true },
      { kcalTolerancePct: 100_000, macroTolerancePct: 100_000 },
    );
    if (refused.ok || refused.error.code !== 'DRIFT_ACK_REQUIRED')
      throw new Error('expected drift');
    expect(refused.error.options).toEqual([{ mealIndex: 2, option: 1 }]);
  });

  it("counts the gym's own plans in the monthly limit", async () => {
    const [org] = await db.insert(s.organizations).values({ name: 'Second gym' }).returning();
    if (!org) throw new Error('organization insert failed');
    const [outlet] = await db
      .insert(s.outlets)
      .values({ orgId: org.id, name: 'Second gym', timezone: 'Asia/Karachi' })
      .returning();
    if (!outlet) throw new Error('outlet insert failed');
    const draft = await generate(3);
    const { id, clientId, generationId } = draft.plan;
    const own = await db
      .select({ id: s.planGenerations.id })
      .from(s.planGenerations)
      .where(eq(s.planGenerations.status, 'SUCCEEDED'));
    const withLimit = (monthlyGenerationQuota: number) => ({
      ...manifest(),
      aiConfig: { ...manifest().aiConfig, monthlyGenerationQuota },
    });
    const madeAt = (outletId: string) => ({
      clientId,
      outletId,
      coachId: seeded.coachId,
      status: 'SUCCEEDED' as const,
      inputs: {},
      config: {},
    });
    await db.insert(s.planGenerations).values(Array.from({ length: 3 }, () => madeAt(outlet.id)));

    const roomForTwo = withLimit(own.length + 2);
    const made = await generatePlan(db, principal(), roomForTwo, clientId, { kind: 'INITIAL', ai });
    expect(made).toMatchObject({ ok: true });
    const input = { ai, expectedGenerationId: generationId };
    expect(await replaceMeals(db, principal(), roomForTwo, id, input)).toMatchObject({ ok: true });

    const [ownOutlet] = await db
      .select({ orgId: s.outlets.orgId })
      .from(s.outlets)
      .where(eq(s.outlets.id, seeded.outletId));
    if (!ownOutlet) throw new Error('outlet missing');
    const [branch] = await db
      .insert(s.outlets)
      .values({ orgId: ownOutlet.orgId, name: 'Own branch', timezone: 'Asia/Karachi' })
      .returning();
    if (!branch) throw new Error('outlet insert failed');
    await db.insert(s.planGenerations).values(madeAt(branch.id));
    const full = { ok: false, error: { code: 'QUOTA_EXCEEDED', used: own.length + 3 } };
    expect(
      await generatePlan(db, principal(), withLimit(own.length + 3), clientId, {
        kind: 'INITIAL',
        ai,
      }),
    ).toMatchObject(full);
  });

  it('keeps the monthly limit for a new plan and for new meals', async () => {
    vi.useFakeTimers({ now: new Date('2026-12-15T12:00:00Z'), toFake: ['Date'] });
    onTestFinished(() => void vi.useRealTimers());
    const plan = await generate(3);
    const { id, clientId, generationId } = plan.plan;
    const [{ used } = { used: 0 }] = await db
      .select({ used: count() })
      .from(s.planGenerations)
      .innerJoin(s.outlets, eq(s.outlets.id, s.planGenerations.outletId))
      .where(and(eq(s.outlets.orgId, seeded.orgId), eq(s.planGenerations.status, 'SUCCEEDED')));
    const roomForOne = {
      ...manifest(),
      aiConfig: { ...manifest().aiConfig, monthlyGenerationQuota: used + 1 },
    };
    const [running] = await db
      .insert(s.planGenerations)
      .values({
        clientId,
        outletId: seeded.outletId,
        coachId: seeded.coachId,
        status: 'RUNNING',
        inputs: {},
        config: {},
      })
      .returning();
    if (!running) throw new Error('generation insert failed');
    const newMeals = () =>
      replaceMeals(db, principal(), roomForOne, id, { ai, expectedGenerationId: generationId });
    const refused = { ok: false, error: { code: 'QUOTA_EXCEEDED', used: used + 1 } };
    expect(
      await generatePlan(db, principal(), roomForOne, clientId, { kind: 'INITIAL', ai }),
    ).toMatchObject(refused);
    expect(await newMeals()).toMatchObject(refused);

    const startedAgo = (ms: number) =>
      db
        .update(s.planGenerations)
        .set({ createdAt: new Date(Date.now() - ms).toISOString() })
        .where(eq(s.planGenerations.id, running.id));
    await startedAgo(NARRATE_MAX_MS);
    expect(await newMeals()).toMatchObject(refused);

    await startedAgo(NARRATE_MAX_MS + 2 * 60_000);
    sql.length = 0;
    expect(await newMeals()).toMatchObject({ ok: true });
    const gym = sql.findIndex((q) => q.includes('from "organizations"') && /for no key/i.test(q));
    const started = sql.findIndex((q) => q.includes('insert into "plan_generations"'));
    const counted = sql.findLastIndex(
      (q, i) => i < started && /select count\(\*\).* from "plan_generations"/.test(q),
    );
    expect(gym).toBeGreaterThanOrEqual(0);
    expect(counted).toBeGreaterThan(gym);
  });

  it('counts new meals for a whole draft in the monthly limit, and still answers a repeat at the limit', async () => {
    const plan = await generate(3);
    const { id, generationId } = plan.plan;
    const none = { ...manifest(), aiConfig: { ...manifest().aiConfig, monthlyGenerationQuota: 0 } };
    const input = { ai, expectedGenerationId: generationId };
    const refused = await replaceMeals(db, principal(), none, id, input);
    expect(refused).toMatchObject({ ok: false, error: { code: 'QUOTA_EXCEEDED', limit: 0 } });
    expect((await getPlanWithItems(db, id))?.items).toEqual(plan.items);

    const made = await replaceMeals(db, principal(), manifest(), id, input);
    expect(made.ok).toBe(true);
    expect(await replaceMeals(db, principal(), none, id, input)).toEqual(made);
  });

  it('add-option fills a third option through the solver, and refuses a fourth', async () => {
    const plan = await generate(3);
    const solver = { manifest: manifest(), ai };
    const added = await patchPlan(
      db,
      principal(),
      plan.plan.id,
      [{ op: 'add-option', mealIndex: 1 }],
      solver,
    );
    if (!added.ok) throw new Error(JSON.stringify(added.error));
    expect(optionsOf(added.value.items, 1)).toEqual([1, 2, 3]);
    expect(optionsOf(added.value.items, 0)).toEqual([1, 2]);

    const refused = await patchPlan(
      db,
      principal(),
      plan.plan.id,
      [{ op: 'add-option', mealIndex: 1 }],
      solver,
    );
    expect(refused).toEqual({
      ok: false,
      error: { code: 'OPTION_LIMIT', mealIndex: 1, option: 4 },
    });
    expect(optionsOf((await getPlanWithItems(db, plan.plan.id))?.items ?? [], 1)).toEqual([
      1, 2, 3,
    ]);
  });

  it('refuses a publish when an option is on kcal but off on protein, until acknowledged', async () => {
    const plan = await generate(3);
    // Every option of the plan on its kcal share and macro shares, then one option's protein halved.
    const t = plan.plan.targets;
    for (const item of plan.items) {
      const share = plan.meals[item.mealIndex]?.share ?? 0;
      const own = plan.items.filter((i) => i.day === item.day && i.mealIndex === item.mealIndex);
      const k = 1 / own.length;
      await db
        .update(s.mealPlanItems)
        .set({
          macros: {
            kcal: t.kcal * share * k,
            proteinG: t.proteinG * share * k * (item.day === 2 && item.mealIndex === 0 ? 0.5 : 1),
            fatG: t.fatG * share * k,
            carbsG: t.carbsG * share * k,
          },
        })
        .where(eq(s.mealPlanItems.id, item.id));
    }
    const tolerances = { kcalTolerancePct: 5, macroTolerancePct: 10 };
    const refused = await publishPlan(
      db,
      principal(),
      plan.plan.id,
      { reviewed: true },
      tolerances,
    );
    if (refused.ok || refused.error.code !== 'DRIFT_ACK_REQUIRED')
      throw new Error('expected drift');
    expect(refused.error.options).toEqual([{ mealIndex: 0, option: 2 }]);
    expect(refused.error.macroTolerancePct).toBe(10);
    const published = await publishPlan(
      db,
      principal(),
      plan.plan.id,
      { reviewed: true, acknowledgeDrift: true },
      tolerances,
    );
    expect(published.ok).toBe(true);
  });

  it('refuses regenerate-meal and add on an option past the next one (no gaps)', async () => {
    const plan = await generate(3);
    const solver = { manifest: manifest(), ai };
    // Remove meal 0's option 2: it holds option 1 only, so option 3 would leave a gap.
    await patchPlan(db, principal(), plan.plan.id, [
      { op: 'remove-option', mealIndex: 0, option: 2 },
    ]);
    const regen = await regenerateMeal(db, principal(), manifest(), ai, plan.plan.id, 3, 0);
    expect(regen).toEqual({ ok: false, error: { code: 'OPTION_GAP', mealIndex: 0, option: 3 } });
    const foodId = plan.items[0]?.foodId ?? '';
    const add = await patchPlan(
      db,
      principal(),
      plan.plan.id,
      [{ op: 'add', day: 3, mealIndex: 0, mealSlot: 'breakfast', foodId, portionGrams: 50 }],
      solver,
    );
    expect(add).toEqual({ ok: false, error: { code: 'OPTION_GAP', mealIndex: 0, option: 3 } });
    expect(optionsOf((await getPlanWithItems(db, plan.plan.id))?.items ?? [], 0)).toEqual([1]);
  });

  it('edits and removes options 4 to 7 of an older draft, and still makes no option past the third', async () => {
    const plan = await generate(3);
    const { id } = plan.plan;
    const breakfast = plan.items.filter((i) => i.mealIndex === 0 && i.day === 1);
    await db.insert(s.mealPlanItems).values(
      [3, 4, 5, 6, 7].flatMap((day) =>
        breakfast.map((i) => ({
          planId: id,
          day,
          mealIndex: 0,
          mealSlot: i.mealSlot,
          mealName: i.mealName,
          foodId: i.foodId,
          portionGrams: i.portionGrams,
          macros: i.macros,
          macrosSource: i.macrosSource,
          position: i.position,
        })),
      ),
    );
    const foodId = breakfast[0]?.foodId ?? '';
    const add = (day: number) =>
      patchPlan(db, principal(), id, [
        { op: 'add', day, mealIndex: 0, mealSlot: 'breakfast', foodId, portionGrams: 50 },
      ]);
    const added = await add(7);
    if (!added.ok) throw new Error(JSON.stringify(added.error));
    expect(added.value.items.filter((i) => i.mealIndex === 0 && i.day === 7)).toHaveLength(
      breakfast.length + 1,
    );
    const renewed = await regenerateMeal(db, principal(), manifest(), ai, id, 5, 0);
    if (!renewed.ok) throw new Error(JSON.stringify(renewed.error));
    expect(optionsOf(renewed.value.items, 0)).toEqual([1, 2, 3, 4, 5, 6, 7]);

    const removed = await patchPlan(
      db,
      principal(),
      id,
      [7, 6, 5, 4].map((option) => ({ op: 'remove-option' as const, mealIndex: 0, option })),
    );
    if (!removed.ok) throw new Error(JSON.stringify(removed.error));
    expect(optionsOf(removed.value.items, 0)).toEqual([1, 2, 3]);

    const limit = { ok: false, error: { code: 'OPTION_LIMIT', mealIndex: 0, option: 4 } };
    expect(await add(4)).toEqual(limit);
    expect(await regenerateMeal(db, principal(), manifest(), ai, id, 4, 0)).toEqual(limit);
    expect(optionsOf((await getPlanWithItems(db, id))?.items ?? [], 0)).toEqual([1, 2, 3]);
  });

  it('add-option must be the only op of its request', async () => {
    const plan = await generate(3);
    const result = await patchPlan(
      db,
      principal(),
      plan.plan.id,
      [
        { op: 'add-option', mealIndex: 0 },
        { op: 'set-title', title: 'x' },
      ],
      { manifest: manifest(), ai },
    );
    expect(result).toEqual({ ok: false, error: { code: 'ADD_OPTION_NOT_ALONE' } });
  });

  describe('fit-amounts', () => {
    const lunchOf = (items: { mealIndex: number; day: number }[], day: number) =>
      items.filter((i) => i.mealIndex === 1 && i.day === day);
    const kcalOf = (items: { macros: { kcal: number } }[]) =>
      items.reduce((total, i) => total + i.macros.kcal, 0);

    it("moves the option's amounts to its meal's share, and nothing else", async () => {
      const { plan, items } = await generate(3);
      const solver = { manifest: manifest(), ai };
      const lunch = items.filter((i) => i.mealIndex === 1 && i.day === 1);
      const halved = await patchPlan(
        db,
        principal(),
        plan.id,
        lunch.map((i) => ({
          op: 'set-portion' as const,
          itemId: i.id,
          portionGrams: i.unit.grams / 2,
        })),
      );
      if (!halved.ok) throw new Error(JSON.stringify(halved.error));
      const before = planDrift(halved.value.plan, halved.value.items, manifest().aiConfig);
      expect(before.options.find((o) => o.mealIndex === 1 && o.option === 1)?.inRange).toBe(false);

      const fitted = await patchPlan(
        db,
        principal(),
        plan.id,
        [{ op: 'fit-amounts', mealIndex: 1, option: 1 }],
        solver,
      );
      if (!fitted.ok) throw new Error(JSON.stringify(fitted.error));
      const now = fitted.value.items.filter((i) => i.mealIndex === 1 && i.day === 1);
      const about = fitted.value.meals[1]?.aboutKcal ?? 0;
      expect(Math.abs(kcalOf(now) - about) / about).toBeLessThanOrEqual(0.051);
      expect(now.map((i) => [i.id, i.foodId])).toEqual(lunch.map((i) => [i.id, i.foodId]));
      for (const i of now) {
        const [food] = await db.select().from(s.foods).where(eq(s.foods.id, i.foodId));
        if (!food) throw new Error('food missing');
        expect(i.macros).toEqual(gramsMacros(food.per100g, i.portionGrams));
      }
      const rest = (all: typeof items) => all.filter((i) => !(i.mealIndex === 1 && i.day === 1));
      expect(rest(fitted.value.items)).toEqual(rest(items));
      expect(fitted.value.plan.targets).toEqual(plan.targets);
    });

    it('says why the amounts can not be fitted, and keeps them', async () => {
      const { plan, items } = await generate(3);
      const solver = { manifest: manifest(), ai };
      const lunch = items.filter((i) => i.mealIndex === 1 && i.day === 1);
      const [olive] = await db.select().from(s.foods).where(eq(s.foods.name, 'Olive oil'));
      if (!olive) throw new Error('no olive oil');
      const [first, ...others] = lunch;
      if (!first) throw new Error('no lunch');
      await patchPlan(db, principal(), plan.id, [
        ...others.map((i) => ({ op: 'remove' as const, itemId: i.id })),
        { op: 'swap', itemId: first.id, foodId: olive.id },
      ]);
      const held = lunchOf((await getPlanWithItems(db, plan.id))?.items ?? [], 1);
      const refused = await patchPlan(
        db,
        principal(),
        plan.id,
        [{ op: 'fit-amounts', mealIndex: 1, option: 1 }],
        solver,
      );
      expect(refused).toMatchObject({
        ok: false,
        error: { code: 'FIT_FAILED', error: { code: 'TARGET_OUT_OF_REACH' } },
      });
      expect(lunchOf((await getPlanWithItems(db, plan.id))?.items ?? [], 1)).toEqual(held);
    });

    it('refuses an option the meal does not have, and foods that are not the ones shown', async () => {
      const { plan } = await generate(3);
      const solver = { manifest: manifest(), ai };
      const fit = (option: number, shown?: { id: string; foodId: string }[]) =>
        patchPlan(
          db,
          principal(),
          plan.id,
          [{ op: 'fit-amounts', mealIndex: 1, option, shown }],
          solver,
        );
      expect(await fit(3)).toEqual({
        ok: false,
        error: { code: 'OPTION_NOT_FOUND', mealIndex: 1, option: 3 },
      });
      expect(await fit(1, [])).toEqual({ ok: false, error: { code: 'PLAN_CHANGED' } });
    });

    it('refuses a plan that was not generated, which has no shares to fit to', async () => {
      const { plan } = await generate(3);
      await db.update(s.mealPlans).set({ generationId: null }).where(eq(s.mealPlans.id, plan.id));
      const solver = { manifest: manifest(), ai };
      const fit = [{ op: 'fit-amounts' as const, mealIndex: 1, option: 1 }];
      expect(await patchPlan(db, principal(), plan.id, fit, solver)).toEqual({
        ok: false,
        error: { code: 'OPTION_NOT_FOUND', mealIndex: 1, option: 1 },
      });
    });
  });

  it('remove-option drops the option, moves later ones up, and refuses the last one', async () => {
    const plan = await generate(3);
    const solver = { manifest: manifest(), ai };
    await patchPlan(db, principal(), plan.plan.id, [{ op: 'add-option', mealIndex: 0 }], solver);
    const before = (await getPlanWithItems(db, plan.plan.id))?.items ?? [];
    const third = before.filter((i) => i.mealIndex === 0 && i.day === 3).map((i) => i.foodId);

    const removed = await patchPlan(db, principal(), plan.plan.id, [
      { op: 'remove-option', mealIndex: 0, option: 1 },
    ]);
    if (!removed.ok) throw new Error(JSON.stringify(removed.error));
    expect(optionsOf(removed.value.items, 0)).toEqual([1, 2]);
    // The old option 3 is now option 2; other meals are untouched.
    expect(
      removed.value.items.filter((i) => i.mealIndex === 0 && i.day === 2).map((i) => i.foodId),
    ).toEqual(third);
    expect(optionsOf(removed.value.items, 1)).toEqual([1, 2]);

    const missing = await patchPlan(db, principal(), plan.plan.id, [
      { op: 'remove-option', mealIndex: 0, option: 3 },
    ]);
    expect(missing).toEqual({
      ok: false,
      error: { code: 'OPTION_NOT_FOUND', mealIndex: 0, option: 3 },
    });

    // Removing both leaves one: the second is refused and the whole batch rolls back.
    const last = await patchPlan(db, principal(), plan.plan.id, [
      { op: 'remove-option', mealIndex: 0, option: 1 },
      { op: 'remove-option', mealIndex: 0, option: 1 },
    ]);
    expect(last).toEqual({ ok: false, error: { code: 'LAST_OPTION', mealIndex: 0, option: 1 } });
    expect(optionsOf((await getPlanWithItems(db, plan.plan.id))?.items ?? [], 0)).toEqual([1, 2]);
  });
});
