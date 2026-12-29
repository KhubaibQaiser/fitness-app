import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { and, eq, inArray } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { MEAL_TEMPLATES } from '@gymos/core/nutrition';
import { schema as s, seed, type Db } from '@gymos/db';
import { tenantManifestSchema } from '../tenancy';
import { putProfile } from './dietary';
import { addSnack, removeSnack } from './plan-snacks';
import {
  generatePlan,
  getPlanWithItems,
  patchPlan,
  planDrift,
  regenerateMeal,
  replaceMeals,
} from './plans';

const manifest = tenantManifestSchema.parse(
  JSON.parse(
    readFileSync(path.resolve(import.meta.dirname, '../../../../infra/tenants/pilot.json'), 'utf8'),
  ),
);
const ai = { mode: 'fallback' as const, verbosity: 'terse' as const };
let db: Db;
let seeded: Awaited<ReturnType<typeof seed>>;

beforeAll(async () => {
  const pglite = drizzle(new PGlite(), { schema: s });
  await migrate(pglite, {
    migrationsFolder: path.resolve(import.meta.dirname, '../../../db/migrations'),
  });
  db = pglite as unknown as Db;
  seeded = await seed(db, {});
});

const principal = () => ({
  userId: seeded.coachUserId,
  coachId: seeded.coachId,
  outletId: seeded.outletId,
});

const read = async (planId: string) => {
  const plan = await getPlanWithItems(db, planId);
  if (!plan) throw new Error('plan missing');
  return plan;
};
type Plan = Awaited<ReturnType<typeof read>>;
type MealCount = 3 | 4 | 5;

const newPlan = async (
  mealCount: MealCount,
  client: Partial<typeof s.clients.$inferInsert> = {},
): Promise<Plan> => {
  const [row] = await db
    .insert(s.clients)
    .values({
      outletId: seeded.outletId,
      name: 'Snacks',
      sex: 'M',
      dob: '1990-01-01',
      heightCm: 178,
      activityLevel: 1.55,
      ...client,
    })
    .returning();
  if (!row) throw new Error('client insert failed');
  await db.insert(s.clientGoals).values({
    clientId: row.id,
    outletId: seeded.outletId,
    preset: 'MAINTAIN',
    rate: 'STANDARD',
    startDate: '2026-10-01',
    startWeightKg: 80,
    expectedWeeklyDeltaKg: 0,
  });
  const made = await generatePlan(db, principal(), manifest, row.id, {
    kind: 'INITIAL',
    mealCount,
    ai,
    override: { reason: 'Cleared by a doctor' },
  });
  if (!made.ok) throw new Error(JSON.stringify(made.error));
  return read(made.value.plan.id);
};

const newPlanWithNoRoomForASnack = async (mealCount: MealCount): Promise<Plan> => {
  const { plan } = await newPlan(mealCount);
  await db
    .update(s.mealPlans)
    .set({ targets: { kcal: 100, proteinG: 7, fatG: 3, carbsG: 11, fiberG: 1 } })
    .where(eq(s.mealPlans.id, plan.id));
  return read(plan.id);
};

const shownOf = ({ items }: Pick<Plan, 'items'>) =>
  items.map(({ id, foodId, portionGrams }) => ({ id, foodId, portionGrams }));

const add = (
  plan: Plan,
  mealCount: MealCount,
  extra: Partial<Parameters<typeof addSnack>[4]> = {},
  tenant = manifest,
) =>
  addSnack(db, principal(), tenant, plan.plan.id, {
    ai,
    mealCount,
    shown: shownOf(plan),
    ...extra,
  });
const remove = (
  plan: Plan,
  mealCount: MealCount,
  mealIndex: number,
  extra: Partial<Parameters<typeof removeSnack>[4]> = {},
  tenant = manifest,
) =>
  removeSnack(db, principal(), tenant, plan.plan.id, {
    mealCount,
    mealIndex,
    shown: shownOf(plan),
    ...extra,
  });

const okOf = <T>(result: { ok: true; value: T } | { ok: false; error: unknown }): T => {
  if (!result.ok) throw new Error(JSON.stringify(result.error));
  return result.value;
};

const foodsOf = ({ items }: Pick<Plan, 'items'>, mealIndex: number) =>
  items
    .filter((i) => i.mealIndex === mealIndex)
    .map(({ day, mealSlot, mealName, foodId, position }) => [
      day,
      mealSlot,
      mealName,
      foodId,
      position,
    ]);
const amountsOf = ({ items }: Pick<Plan, 'items'>, mealIndex: number, option?: number) =>
  items
    .filter((i) => i.mealIndex === mealIndex && (option === undefined || i.day === option))
    .map(({ day, foodId, portionGrams, macros, macrosSource }) => ({
      day,
      foodId,
      portionGrams,
      macros,
      macrosSource,
    }));

const inRangeAt = (plan: Pick<Plan, 'plan' | 'items'>, mealCount: MealCount) =>
  new Map(
    planDrift({ ...plan.plan, mealCount }, plan.items, manifest.aiConfig).options.map((o) => [
      `${o.mealIndex}:${o.option}`,
      o.inRange,
    ]),
  );

const expectMoved = (
  before: Plan,
  after: Awaited<ReturnType<typeof read>> & {
    notResized: { mealIndex: number; option: number }[];
  },
  moves: [from: number, to: number][],
) => {
  const mealCount = after.plan.mealCount;
  if (mealCount === null) throw new Error('no meal count');
  const drift = planDrift(after.plan, after.items, manifest.aiConfig).options;
  for (const [from, to] of moves) {
    expect(foodsOf(after, to)).toEqual(foodsOf(before, from));
    const alreadyFit = inRangeAt(
      {
        ...before,
        items: before.items.map((i) => ({ ...i, mealIndex: i.mealIndex === from ? to : -1 })),
      },
      mealCount,
    );
    for (const option of new Set(
      before.items.filter((i) => i.mealIndex === from).map((i) => i.day),
    )) {
      const named = after.notResized.some((o) => o.mealIndex === to && o.option === option);
      const same = () =>
        expect(amountsOf(after, to, option)).toEqual(amountsOf(before, from, option));
      if (alreadyFit.get(`${to}:${option}`) === true) {
        same();
        expect(named).toBe(false);
      } else if (named) {
        same();
      } else {
        const now = drift.find((o) => o.mealIndex === to && o.option === option);
        expect(Math.abs(now?.offPct ?? 100)).toBeLessThanOrEqual(
          Math.ceil(manifest.aiConfig.kcalTolerancePct),
        );
      }
    }
  }
  expect(after.plan.targets).toEqual(before.plan.targets);
  expect(after.meals.map((m) => m.mealSlot)).toEqual(MEAL_TEMPLATES[mealCount].map((m) => m.slot));
  for (const item of after.items) {
    expect(item.mealSlot).toBe(MEAL_TEMPLATES[mealCount][item.mealIndex]?.slot);
  }
};

describe('addSnack', () => {
  it('puts the first snack between lunch and dinner', async () => {
    const plan = await newPlan(3);
    const added = okOf(await add(plan, 3));
    expect(added.plan.mealCount).toBe(4);
    expect(added.snack.mealIndex).toBe(2);
    expect(added.snack.empty).toBe(added.items.every((i) => i.mealIndex !== 2));
    expectMoved(plan, added, [
      [0, 0],
      [1, 1],
      [2, 3],
    ]);
    const { snack: _snack, notResized: _notResized, ...stored } = added;
    expect(await read(plan.plan.id)).toEqual(stored);
  });

  it('moves the first snack to the morning and puts the second in the afternoon', async () => {
    const plan = await newPlan(4);
    const added = okOf(await add(plan, 4));
    expect(added.plan.mealCount).toBe(5);
    expect(added.snack.mealIndex).toBe(3);
    expectMoved(plan, added, [
      [0, 0],
      [2, 1],
      [1, 2],
      [3, 4],
    ]);
  });

  it('fills the snack with one option that fits, when the planner finds one', async () => {
    const plan = await newPlan(3);
    const wide = {
      ...manifest,
      aiConfig: { ...manifest.aiConfig, kcalTolerancePct: 25, macroTolerancePct: 60 },
    };
    const added = okOf(await add(plan, 3, {}, wide));
    expect(added.snack).toEqual({ mealIndex: 2, empty: false });
    const snack = added.items.filter((i) => i.mealIndex === 2);
    expect(new Set(snack.map((i) => i.day))).toEqual(new Set([1]));
    const drift = planDrift(added.plan, added.items, wide.aiConfig).options;
    expect(drift.filter((o) => o.mealIndex === 2)).toMatchObject([{ option: 1, inRange: true }]);
  });

  it('adds an empty snack when the planner finds none in range', async () => {
    const plan = await newPlanWithNoRoomForASnack(4);
    const added = okOf(await add(plan, 4));
    expect(added.snack).toEqual({ mealIndex: 3, empty: true });
    expect(added.plan.mealCount).toBe(5);
    expect(added.items.some((i) => i.mealIndex === 3)).toBe(false);
    expect(added.items).toHaveLength(plan.items.length);
    expect(planDrift(added.plan, added.items, manifest.aiConfig).options).toContainEqual(
      expect.objectContaining({ mealIndex: 3, option: 1, empty: true, inRange: false }),
    );
  });

  it('keeps an option its foods can not resize, and names it', async () => {
    const plan = await newPlan(3);
    const [olive] = await db.select().from(s.foods).where(eq(s.foods.name, 'Olive oil'));
    const [first, ...others] = plan.items.filter((i) => i.mealIndex === 2 && i.day === 1);
    if (!olive || !first) throw new Error('no olive oil or no dinner');
    const oily = okOf(
      await patchPlan(db, principal(), plan.plan.id, [
        ...others.map((i) => ({ op: 'remove' as const, itemId: i.id })),
        { op: 'swap', itemId: first.id, foodId: olive.id },
      ]),
    );
    const added = okOf(await add(oily, 3));
    expect(added.notResized).toContainEqual({ mealIndex: 3, option: 1 });
    expect(amountsOf(added, 3, 1)).toEqual(amountsOf(oily, 2, 1));
  });

  it('never changes an option with typed macros, and names it when it is off its new target', async () => {
    const plan = await newPlan(3);
    const lunch = plan.items.find((i) => i.mealIndex === 1 && i.day === 1);
    if (!lunch) throw new Error('no lunch');
    const typed = okOf(
      await patchPlan(db, principal(), plan.plan.id, [
        {
          op: 'override-macros',
          itemId: lunch.id,
          macros: { kcal: 2000, proteinG: 1, fatG: 1, carbsG: 1 },
        },
      ]),
    );
    const added = okOf(await add(typed, 3));
    expect(amountsOf(added, 1, 1)).toEqual(amountsOf(typed, 1, 1));
    expect(added.notResized).toContainEqual({ mealIndex: 1, option: 1 });
  });

  it('refuses a third snack', async () => {
    const plan = await newPlan(5);
    expect(await add(plan, 5)).toEqual({ ok: false, error: { code: 'SNACK_LIMIT' } });
    expect(await read(plan.plan.id)).toEqual(plan);
  });

  it('never picks a food with an allergen the client must avoid', async () => {
    const plan = await newPlan(3);
    const tags = ['milk', 'egg', 'tree_nut'];
    okOf(
      await putProfile(
        db,
        principal(),
        plan.plan.clientId,
        tags.map((tag) => ({ type: 'ALLERGY_SEVERE', code: `allergen:${tag}` })),
      ),
    );
    const wide = {
      ...manifest,
      aiConfig: { ...manifest.aiConfig, kcalTolerancePct: 60, macroTolerancePct: 300 },
    };
    const added = okOf(await add(plan, 3, {}, wide));
    const ids = added.items.filter((i) => i.mealIndex === 2).map((i) => i.foodId);
    expect(ids).not.toHaveLength(0);
    const foods = await db.select().from(s.foods).where(inArray(s.foods.id, ids));
    expect(foods.filter((f) => f.allergenTags.some((tag) => tags.includes(tag)))).toEqual([]);
  });

  it('asks for a reason each time when the client needs one, and keeps it in the audit log', async () => {
    const plan = await newPlan(3, { medicalFlags: { pregnant: true } });
    const blocked = {
      ok: false,
      error: { code: 'BLOCKED_REQUIRES_OVERRIDE', reasons: ['PREGNANCY'] },
    };
    expect(await add(plan, 3)).toEqual(blocked);
    expect(await read(plan.plan.id)).toEqual(plan);
    const one = okOf(await add(plan, 3, { override: { reason: 'Seen by her doctor' } }));
    expect(await add(one, 4)).toEqual(blocked);
    const [audit] = await db
      .select()
      .from(s.auditLog)
      .where(and(eq(s.auditLog.resourceId, plan.plan.id), eq(s.auditLog.action, 'plan.add_snack')));
    expect(audit?.before).toEqual({ mealCount: 3 });
    expect(audit?.after).toMatchObject({
      mealCount: 4,
      mealIndex: 2,
      override: { byUserId: seeded.coachUserId, reason: 'Seen by her doctor' },
    });
    expect((await remove(one, 4, 2)).ok).toBe(true);
  });

  it('does not count in the monthly limit, and works when the limit is reached', async () => {
    const plan = await newPlan(3);
    const before = await db.$count(s.planGenerations);
    const full = {
      ...manifest,
      aiConfig: { ...manifest.aiConfig, monthlyGenerationQuota: 1 },
    };
    const added = okOf(await add(plan, 3, {}, full));
    okOf(await remove(added, 4, 2, {}, full));
    expect(await db.$count(s.planGenerations)).toBe(before);
  });

  it('adds one snack when two requests arrive at the same moment', async () => {
    const plan = await newPlan(3);
    const results = await Promise.all([add(plan, 3), add(plan, 3)]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.find((r) => !r.ok)).toEqual({ ok: false, error: { code: 'PLAN_CHANGED' } });
    expect((await read(plan.plan.id)).plan.mealCount).toBe(4);
  });

  it('refuses a stale meal count, stale foods, and foods from before a snack was added', async () => {
    const plan = await newPlan(3);
    const changed = { ok: false, error: { code: 'PLAN_CHANGED' } };
    expect(await add(plan, 4)).toEqual(changed);
    expect(await add(plan, 3, { shown: shownOf(plan).slice(1) })).toEqual(changed);
    expect(await read(plan.plan.id)).toEqual(plan);
    okOf(await add(plan, 3));
    const amount = { op: 'add-option' as const, mealIndex: 2 };
    expect(
      await patchPlan(
        db,
        principal(),
        plan.plan.id,
        [amount],
        { manifest, ai },
        undefined,
        shownOf(plan),
      ),
    ).toEqual(changed);
  });

  it('refuses a live plan, a plan with no known meal count, and a missing plan', async () => {
    const live = await newPlan(3);
    await db
      .update(s.mealPlans)
      .set({ status: 'PUBLISHED' })
      .where(eq(s.mealPlans.id, live.plan.id));
    expect(await add(live, 3)).toEqual({
      ok: false,
      error: { code: 'PLAN_NOT_EDITABLE', status: 'PUBLISHED' },
    });
    const unknown = await newPlan(3);
    await db
      .update(s.mealPlans)
      .set({ generationId: null })
      .where(eq(s.mealPlans.id, unknown.plan.id));
    expect(await add(unknown, 3)).toEqual({ ok: false, error: { code: 'MEAL_COUNT_UNKNOWN' } });
    expect(
      await addSnack(db, principal(), manifest, crypto.randomUUID(), {
        ai,
        mealCount: 3,
        shown: [],
      }),
    ).toEqual({ ok: false, error: { code: 'PLAN_NOT_FOUND' } });
  });

  const holdNextTransaction = () => {
    const signal = () => {
      let fire: () => void = () => undefined;
      const fired = new Promise<void>((resolve) => {
        fire = resolve;
      });
      return { fired, fire: () => fire() };
    };
    const started = signal();
    const gate = signal();
    const original = db.transaction.bind(db);
    const spy = vi.spyOn(db, 'transaction').mockImplementationOnce(async (run, config) => {
      started.fire();
      await gate.fired;
      return original(run, config);
    });
    return {
      started: started.fired,
      release: () => {
        gate.fire();
        spy.mockRestore();
      },
    };
  };

  it("refuses when the client's food rules changed while the snack was being made", async () => {
    const plan = await newPlan(3);
    const hold = holdNextTransaction();
    const held = add(plan, 3);
    await hold.started;
    okOf(
      await putProfile(db, principal(), plan.plan.clientId, [
        { type: 'ALLERGY_SEVERE', code: 'allergen:milk' },
      ]),
    );
    hold.release();
    expect(await held).toEqual({ ok: false, error: { code: 'FOOD_RULES_CHANGED' } });
    const now = await read(plan.plan.id);
    expect(now.items).toEqual(plan.items);
    expect(now.plan.mealCount).toBe(3);
  });

  it.each([
    [
      'an edit',
      async (plan: Plan) => {
        const [food] = await db.select({ id: s.foods.id }).from(s.foods).limit(1);
        if (!food) throw new Error('seed has no food');
        return patchPlan(db, principal(), plan.plan.id, [
          {
            op: 'add',
            day: 1,
            mealIndex: 2,
            mealSlot: 'snack',
            foodId: food.id,
            portionGrams: 50,
          },
        ]);
      },
    ],
    [
      'one new meal',
      (plan: Plan) => regenerateMeal(db, principal(), manifest, ai, plan.plan.id, 1, 2),
    ],
  ])('refuses %s that began before a snack was added', async (_what, begin) => {
    const plan = await newPlan(4);
    const hold = holdNextTransaction();
    const held = begin(plan);
    await hold.started;
    const added = okOf(await add(plan, 4));
    hold.release();
    expect(await held).toEqual({ ok: false, error: { code: 'PLAN_CHANGED' } });
    expect((await read(plan.plan.id)).items).toEqual(added.items);
  });

  it('keeps the snack when the whole draft gets new meals', async () => {
    const plan = await newPlan(3);
    okOf(await add(plan, 3));
    const replaced = okOf(
      await replaceMeals(db, principal(), manifest, plan.plan.id, {
        ai,
        expectedGenerationId: plan.plan.generationId,
      }),
    );
    expect(replaced.plan.mealCount).toBe(4);
    expect(new Set(replaced.items.map((i) => i.mealIndex))).toEqual(new Set([0, 1, 2, 3]));
  });
});

describe('removeSnack', () => {
  it('removes the only snack', async () => {
    const plan = await newPlan(4);
    const removed = okOf(await remove(plan, 4, 2));
    expect(removed.plan.mealCount).toBe(3);
    expectMoved(plan, removed, [
      [0, 0],
      [1, 1],
      [3, 2],
    ]);
    const [audit] = await db
      .select()
      .from(s.auditLog)
      .where(
        and(eq(s.auditLog.resourceId, plan.plan.id), eq(s.auditLog.action, 'plan.remove_snack')),
      );
    expect(audit).toMatchObject({
      before: { mealCount: 4, mealIndex: 2 },
      after: { mealCount: 3 },
    });
  });

  it.each([
    ['morning', 1, 3],
    ['afternoon', 3, 1],
  ])(
    'removes the %s snack of two and keeps the other between lunch and dinner',
    async (_n, gone, kept) => {
      const plan = await newPlan(5);
      const removed = okOf(await remove(plan, 5, gone));
      expect(removed.plan.mealCount).toBe(4);
      expectMoved(plan, removed, [
        [0, 0],
        [2, 1],
        [kept, 2],
        [4, 3],
      ]);
    },
  );

  it('removes a snack that holds no food', async () => {
    const plan = await newPlanWithNoRoomForASnack(4);
    const added = okOf(await add(plan, 4));
    expect(added.snack.empty).toBe(true);
    const removed = okOf(await remove(added, 5, 3));
    expect(removed.plan.mealCount).toBe(4);
    expect(removed.items).toHaveLength(plan.items.length);
  });

  it('refuses a meal that is not a snack, and a stale page', async () => {
    const plan = await newPlan(4);
    expect(await remove(plan, 4, 1)).toEqual({ ok: false, error: { code: 'SNACK_NOT_FOUND' } });
    expect(await remove(plan, 4, 9)).toEqual({ ok: false, error: { code: 'SNACK_NOT_FOUND' } });
    expect(await remove(plan, 5, 2)).toEqual({ ok: false, error: { code: 'PLAN_CHANGED' } });
    expect(await remove(plan, 4, 2, { shown: [] })).toEqual({
      ok: false,
      error: { code: 'PLAN_CHANGED' },
    });
    expect(await read(plan.plan.id)).toEqual(plan);
  });

  it('keeps every food of an older plan whose items are outside its pattern', async () => {
    const plan = await newPlan(4);
    const [first] = plan.items;
    if (!first) throw new Error('no item');
    await db.update(s.mealPlanItems).set({ mealIndex: 6 }).where(eq(s.mealPlanItems.id, first.id));
    const odd = await read(plan.plan.id);
    const added = okOf(await add(odd, 4));
    expect(added.items.filter((i) => i.mealIndex === 7).map((i) => i.foodId)).toEqual([
      first.foodId,
    ]);
  });
});

describe('the number of meals of a plan', () => {
  it('comes from the generation until a snack changes it', async () => {
    const plan = await newPlan(4);
    const [row] = await db.select().from(s.mealPlans).where(eq(s.mealPlans.id, plan.plan.id));
    expect(row?.mealCount).toBeNull();
    expect(plan.plan.mealCount).toBe(4);
    expect(okOf(await remove(plan, 4, 2)).plan.mealCount).toBe(3);
  });

  it('starts again from the generation when an emptied draft is filled', async () => {
    const plan = await newPlan(3);
    okOf(await add(plan, 3));
    await db.delete(s.mealPlanItems).where(eq(s.mealPlanItems.planId, plan.plan.id));
    const made = okOf(
      await generatePlan(db, principal(), manifest, plan.plan.clientId, {
        kind: 'ADJUSTMENT',
        mealCount: 5,
        ai,
      }),
    );
    expect(made.plan).toMatchObject({ id: plan.plan.id, mealCount: 5 });
  });
});
