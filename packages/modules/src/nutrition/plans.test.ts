import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { and, eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { beforeAll, describe, expect, it } from 'vitest';
import { schema as s, seed, type Db } from '@gymos/db';
import { tenantManifestSchema } from '../tenancy';
import {
  diffPlanItems,
  generatePlan,
  getPlanWithItems,
  patchPlan,
  pdfMeals,
  planDrift,
  planMeals,
  publishPlan,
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

beforeAll(async () => {
  const pglite = drizzle(new PGlite(), { schema: s });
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
      { kcalTolerancePct: 5 },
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
    macros: { kcal, proteinG: 10, fatG: 5, carbsG: 20, ...macros },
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
      { kcalTolerancePct: 5 },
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
    expect(planDrift(plan, [item(1, 0, 600)], { kcalTolerancePct: 8 }).options[0]?.inRange).toBe(
      true,
    );
  });

  it('shows a meal with no option as one empty option that is never in range', () => {
    const drift = planDrift(plan, [item(1, 0, 560)], { kcalTolerancePct: 5 });
    expect(drift.options.filter((o) => o.empty).map((o) => [o.mealIndex, o.option])).toEqual([
      [1, 1],
      [2, 1],
    ]);
    expect(drift.options[1]).toMatchObject({ offPct: null, inRange: false, kcal: 0 });
  });

  it("can't check a plan without a generation, so no option is in range", () => {
    const drift = planDrift({ ...plan, mealCount: null }, [item(1, 0, 560)], {
      kcalTolerancePct: 5,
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
      portionGrams: 100.4,
      foodName: food,
    }) as unknown as Parameters<typeof pdfMeals>[0][number];

  it('prints every option of every meal, snacks included, and titles only a meal with several', () => {
    const meals = pdfMeals([
      row(1, 0, 'breakfast', 0, 'Egg'),
      row(2, 0, 'breakfast', 0, 'Oats'),
      row(3, 0, 'breakfast', 0, 'Poha'),
      row(1, 1, 'snack', 0, 'Apple'),
      row(1, 2, 'dinner', 1, 'Rice'),
      row(1, 2, 'dinner', 0, 'Chicken'),
      row(1, 3, 'snack', 0, 'Nuts'),
    ]);
    expect(meals.map((m) => m.name)).toEqual(['Breakfast', 'Snack 1', 'Dinner', 'Snack 2']);
    expect(meals[0]?.options).toEqual([
      { title: 'Option 1', items: ['100 g Egg'] },
      { title: 'Option 2', items: ['100 g Oats'] },
      { title: 'Option 3', items: ['100 g Poha'] },
    ]);
    expect(meals[2]?.options).toEqual([{ title: '', items: ['100 g Chicken', '100 g Rice'] }]);
  });
});

describe('diffPlanItems', () => {
  const row = (day: number, mealIndex: number, foodId: string, grams: number) =>
    ({
      day,
      mealIndex,
      mealSlot: 'lunch',
      foodId,
      portionGrams: grams,
      macros: { kcal: grams, proteinG: 0, fatG: 0, carbsG: 0 },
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

    const tolerances = { kcalTolerancePct: 5 };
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
      { kcalTolerancePct: 100_000 },
    );
    if (refused.ok || refused.error.code !== 'DRIFT_ACK_REQUIRED')
      throw new Error('expected drift');
    expect(refused.error.options).toEqual([{ mealIndex: 2, option: 1 }]);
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
    expect(refused).toEqual({ ok: false, error: { code: 'OPTION_LIMIT', mealIndex: 1 } });
    expect(optionsOf((await getPlanWithItems(db, plan.plan.id))?.items ?? [], 1)).toEqual([
      1, 2, 3,
    ]);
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
