import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { and, eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { beforeAll, describe, expect, it } from 'vitest';
import { schema as s, seed, type Db } from '@gymos/db';
import { tenantManifestSchema } from '../tenancy';
import {
  clonesForApplyDayToWeek,
  gramsMacros,
  normalizePlanTitle,
  type CheckableOp,
  type PlanItemRow,
} from './plan-ops';
import { checkPlan, generatePlan, getPlanWithItems, patchPlan, planDriftReport } from './plans';

describe('gramsMacros', () => {
  const per100g = { kcal: 200, proteinG: 20, fatG: 10, carbsG: 5, fiberG: 0 };

  it('scales linearly to portion grams', () => {
    expect(gramsMacros(per100g, 50)).toEqual({
      kcal: 100,
      proteinG: 10,
      fatG: 5,
      carbsG: 2.5,
    });
  });

  it('rounds kcal to int and macros to 1 decimal', () => {
    expect(gramsMacros({ ...per100g, proteinG: 33.33 }, 30).proteinG).toBe(10);
  });
});

describe('normalizePlanTitle', () => {
  it('returns null for blank input', () => {
    expect(normalizePlanTitle('')).toBeNull();
    expect(normalizePlanTitle('   ')).toBeNull();
  });

  it('trims and caps length', () => {
    expect(normalizePlanTitle('  Fat loss  ')).toBe('Fat loss');
    expect(normalizePlanTitle('x'.repeat(100))?.length).toBe(50);
  });
});

describe('clonesForApplyDayToWeek', () => {
  const item = (day: number, foodId: string): PlanItemRow => ({
    id: `id-${foodId}`,
    planId: 'plan-1',
    day,
    mealIndex: 0,
    mealSlot: 'breakfast',
    mealName: 'Breakfast',
    foodId,
    portionGrams: 100,
    macros: { kcal: 100, proteinG: 10, fatG: 5, carbsG: 5 },
    macrosSource: 'food_db',
    prepNotes: null,
    position: 0,
  });

  it('clones the source option onto the other two options only', () => {
    const source = [item(1, 'food-a'), item(1, 'food-b')];
    const clones = clonesForApplyDayToWeek('plan-1', 1, source);
    expect(clones).toHaveLength(4);
    expect(clones.every((c) => c.day !== 1)).toBe(true);
    expect(new Set(clones.map((c) => c.day))).toEqual(new Set([2, 3]));
    expect(clones.filter((c) => c.day === 2).map((c) => c.foodId)).toEqual(['food-a', 'food-b']);
  });

  it('returns empty when source has no items', () => {
    expect(clonesForApplyDayToWeek('plan-1', 3, [])).toEqual([]);
  });
});

describe('a whole-plan save and its check', () => {
  const manifest = tenantManifestSchema.parse(
    JSON.parse(
      readFileSync(
        path.resolve(import.meta.dirname, '../../../../infra/tenants/pilot.json'),
        'utf8',
      ),
    ),
  );
  let db: Db;
  let seeded: Awaited<ReturnType<typeof seed>>;
  let foodA = '';
  let foodB = '';

  beforeAll(async () => {
    const pglite = drizzle(new PGlite(), { schema: s });
    await migrate(pglite, {
      migrationsFolder: path.resolve(import.meta.dirname, '../../../db/migrations'),
    });
    db = pglite as unknown as Db;
    seeded = await seed(db, {});
    const [a, b] = await db.select({ id: s.foods.id }).from(s.foods).orderBy(s.foods.id).limit(2);
    if (!a || !b) throw new Error('seed has too few foods');
    foodA = a.id;
    foodB = b.id;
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
  const newPlan = async (): Promise<Plan> => {
    const [client] = await db
      .insert(s.clients)
      .values({
        outletId: seeded.outletId,
        name: 'One save',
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
    const made = await generatePlan(db, principal(), manifest, client.id, {
      kind: 'INITIAL',
      mealCount: 3,
      ai: { mode: 'fallback', verbosity: 'terse' },
    });
    if (!made.ok) throw new Error(JSON.stringify(made.error));
    return read(made.value.plan.id);
  };
  const shownOf = ({ items }: Plan) =>
    items.map(({ id, foodId, portionGrams }) => ({ id, foodId, portionGrams }));
  const save = (plan: Plan, ops: CheckableOp[], shown?: ReturnType<typeof shownOf>) =>
    patchPlan(db, principal(), plan.plan.id, ops, undefined, undefined, shown);
  const check = (plan: Plan, ops: CheckableOp[], shown?: ReturnType<typeof shownOf>) =>
    checkPlan(db, principal(), plan.plan.id, ops, manifest.aiConfig, shown);
  const stored = async (plan: Plan) => ({
    ...(await read(plan.plan.id)),
    feedback: await db
      .select()
      .from(s.aiFeedbackEvents)
      .where(eq(s.aiFeedbackEvents.planId, plan.plan.id)),
    audit: await db.$count(s.auditLog),
  });
  const optionOf = ({ items }: Pick<Plan, 'items'>, mealIndex: number, option: number) =>
    items.filter((i) => i.mealIndex === mealIndex && i.day === option);
  const itemOf = (plan: Plan, mealIndex: number, option: number, at = 0) => {
    const item = optionOf(plan, mealIndex, option)[at];
    if (!item) throw new Error('no item');
    return item;
  };
  const add = (day: number, foodId: string, portionGrams = 50): CheckableOp => ({
    op: 'add',
    day,
    mealIndex: 0,
    mealSlot: 'breakfast',
    foodId,
    portionGrams,
  });
  const amount = (plan: Plan): CheckableOp => ({
    op: 'set-portion',
    itemId: itemOf(plan, 0, 1).id,
    portionGrams: 77,
  });
  const contentOf = (items: Plan['items']) =>
    items.map(({ mealIndex, day, foodId, portionGrams, unit, amount: units, macros }) => ({
      mealIndex,
      day,
      foodId,
      portionGrams,
      unit,
      units,
      macros,
    }));

  it('saves when the plan on screen is the one it holds, in any order', async () => {
    const plan = await newPlan();
    const saved = await save(plan, [amount(plan)], shownOf(plan).reverse());
    expect(saved.ok).toBe(true);
    expect(itemOf(await read(plan.plan.id), 0, 1).portionGrams).toBe(77);
  });

  it.each([
    ['another amount', (plan: Plan) => shownOf(plan).map((i) => ({ ...i, portionGrams: 1 }))],
    ['a food less', (plan: Plan) => shownOf(plan).slice(1)],
    ['a food more', (plan: Plan) => [...shownOf(plan), { ...itemOf(plan, 0, 1), id: foodA }]],
  ])('refuses a save and a check from a page with %s, and stores nothing', async (_n, shown) => {
    const plan = await newPlan();
    const before = await stored(plan);
    const refused = { ok: false, error: { code: 'PLAN_CHANGED' } };
    expect(await save(plan, [amount(plan)], shown(plan))).toEqual(refused);
    expect(await check(plan, [amount(plan)], shown(plan))).toEqual(refused);
    expect(await stored(plan)).toEqual(before);
  });

  it('says the plan changed when the changed food itself is gone, and that it is gone without shown', async () => {
    const plan = await newPlan();
    const { id } = itemOf(plan, 0, 1);
    expect((await save(plan, [{ op: 'remove', itemId: id }])).ok).toBe(true);
    const change: CheckableOp = { op: 'set-portion', itemId: id, portionGrams: 77 };
    expect(await save(plan, [change], shownOf(plan))).toEqual({
      ok: false,
      error: { code: 'PLAN_CHANGED' },
    });
    expect(await save(plan, [change])).toEqual({
      ok: false,
      error: { code: 'ITEM_NOT_FOUND', itemId: id },
    });
  });

  it('saves without shown though another food changed since', async () => {
    const plan = await newPlan();
    const other: CheckableOp = {
      op: 'set-portion',
      itemId: itemOf(plan, 1, 1).id,
      portionGrams: 88,
    };
    expect((await save(plan, [other])).ok).toBe(true);
    expect((await save(plan, [amount(plan)])).ok).toBe(true);
  });

  const wholeList = (plan: Plan): CheckableOp[] => [
    { op: 'swap', itemId: itemOf(plan, 0, 2).id, foodId: foodB },
    { op: 'set-portion', itemId: itemOf(plan, 0, 2).id, portionGrams: 61 },
    { op: 'remove', itemId: itemOf(plan, 1, 1).id },
    add(2, foodA, 41),
    add(3, foodB, 42),
    add(3, foodA, 43),
    { op: 'remove-option', mealIndex: 0, option: 1 },
  ];

  it('lands every change on its option when an option is removed in the same save', async () => {
    const plan = await newPlan();
    const kept = optionOf(plan, 0, 2).slice(1);
    const saved = await save(plan, wholeList(plan), shownOf(plan));
    if (!saved.ok) throw new Error(JSON.stringify(saved.error));
    const breakfast = (option: number) =>
      optionOf(saved.value, 0, option).map(({ foodId, portionGrams }) => [foodId, portionGrams]);
    expect(breakfast(1)).toEqual([
      [foodB, 61],
      ...kept.map(({ foodId, portionGrams }) => [foodId, portionGrams]),
      [foodA, 41],
    ]);
    expect(breakfast(2)).toEqual([
      [foodB, 42],
      [foodA, 43],
    ]);
    expect(breakfast(3)).toEqual([]);
    expect(optionOf(saved.value, 1, 1)).toEqual(optionOf(plan, 1, 1).slice(1));
    expect(optionOf(saved.value, 2, 1)).toEqual(optionOf(plan, 2, 1));
  });

  it('starts two options, and removes the only saved one, in one save', async () => {
    const plan = await newPlan();
    expect((await save(plan, [{ op: 'remove-option', mealIndex: 0, option: 2 }])).ok).toBe(true);
    const saved = await save(plan, [
      add(2, foodA),
      add(3, foodB),
      { op: 'remove-option', mealIndex: 0, option: 1 },
    ]);
    if (!saved.ok) throw new Error(JSON.stringify(saved.error));
    expect(optionOf(saved.value, 0, 1).map((i) => i.foodId)).toEqual([foodA]);
    expect(optionOf(saved.value, 0, 2).map((i) => i.foodId)).toEqual([foodB]);
  });

  const threeOptions = async () => {
    const plan = await newPlan();
    expect((await save(plan, [add(3, foodA, 31)])).ok).toBe(true);
    return read(plan.plan.id);
  };
  const oneOption = async () => {
    const plan = await newPlan();
    const removed = await save(plan, [{ op: 'remove-option', mealIndex: 0, option: 2 }]);
    expect(removed.ok).toBe(true);
    return read(plan.plan.id);
  };

  const oneFood = async () => {
    const plan = await oneOption();
    const removed = await save(
      plan,
      optionOf(plan, 0, 1)
        .slice(1)
        .map(({ id }) => ({ op: 'remove', itemId: id })),
    );
    expect(removed.ok).toBe(true);
    return read(plan.plan.id);
  };

  type Case = [
    string,
    () => Promise<Plan>,
    (plan: Plan) => CheckableOp[],
    (plan: Plan) => string[][],
  ];
  const removeOption = (option: number, mealIndex = 0): CheckableOp => ({
    op: 'remove-option',
    mealIndex,
    option,
  });
  const emptied = (plan: Plan, option: number): CheckableOp[] =>
    optionOf(plan, 0, option).map(({ id }) => ({ op: 'remove', itemId: id }));
  it.each<Case>([
    [
      'three options, one removed, one built',
      threeOptions,
      () => [
        { op: 'remove-option', mealIndex: 0, option: 2 },
        add(3, foodB, 32),
        add(3, foodA, 33),
      ],
      (plan: Plan) => [optionOf(plan, 0, 1).map((i) => i.foodId), [foodA], [foodB, foodA]],
    ],
    [
      'the only option removed, one built',
      oneOption,
      () => [
        add(2, foodB, 32),
        add(2, foodA, 33),
        { op: 'remove-option', mealIndex: 0, option: 1 },
      ],
      () => [[foodB, foodA], [], []],
    ],
    [
      'the only option removed first, three built',
      oneOption,
      () => [removeOption(1), add(1, foodB), add(2, foodA), add(3, foodB)],
      () => [[foodB], [foodA], [foodB]],
    ],
    [
      'all three options removed, three built',
      threeOptions,
      () => [
        removeOption(3),
        removeOption(2),
        removeOption(1),
        add(1, foodB),
        add(2, foodA),
        add(3, foodA),
      ],
      () => [[foodB], [foodA], [foodA]],
    ],
    [
      'an option emptied and refilled, one before it removed, one built',
      threeOptions,
      (plan) => [...emptied(plan, 2), removeOption(1), add(1, foodB), add(3, foodB)],
      () => [[foodB], [foodA], [foodB]],
    ],
    [
      'an option emptied and refilled, one after it removed, one built',
      threeOptions,
      (plan) => [...emptied(plan, 2), removeOption(3), add(2, foodB), add(3, foodA)],
      (plan) => [optionOf(plan, 0, 1).map((i) => i.foodId), [foodB], [foodA]],
    ],
    [
      'two options emptied, the higher one first, and refilled from the lowest',
      threeOptions,
      (plan) => [
        ...emptied(plan, 2),
        ...emptied(plan, 1),
        removeOption(3),
        add(1, foodA),
        add(1, foodB),
        add(2, foodB),
        add(2, foodA),
      ],
      () => [[foodA, foodB], [foodB, foodA], []],
    ],
    [
      'the first option emptied and refilled, the next one removed, one built',
      threeOptions,
      (plan) => [...emptied(plan, 1), removeOption(2), add(1, foodB), add(3, foodB)],
      () => [[foodB], [foodA], [foodB]],
    ],
  ])('checks and saves %s', async (_name, make, list, expected) => {
    const plan = await make();
    const ops = list(plan);
    const foods = ({ items }: Pick<Plan, 'items'>) =>
      [1, 2, 3].map((option) => optionOf({ items }, 0, option).map((i) => i.foodId));
    const checked = await check(plan, ops, shownOf(plan));
    if (!checked.ok) throw new Error(JSON.stringify(checked.error));
    expect(foods(checked.value)).toEqual(expected(plan));
    expect(await read(plan.plan.id)).toEqual(plan);
    const saved = await save(plan, ops, shownOf(plan));
    if (!saved.ok) throw new Error(JSON.stringify(saved.error));
    expect(foods(saved.value)).toEqual(expected(plan));
  });

  it.each<[string, () => Promise<Plan>, (plan: Plan) => CheckableOp[], number, number]>([
    ['the only option', oneOption, () => [removeOption(1)], 0, 1],
    ['both options', newPlan, () => [removeOption(2), removeOption(1)], 0, 1],
    ['the only food', oneFood, (plan) => emptied(plan, 1), 0, 1],
    [
      'every food of a meal, one by one, beside an option of another meal',
      newPlan,
      (plan) => [...emptied(plan, 1), ...emptied(plan, 2), removeOption(2, 1)],
      0,
      2,
    ],
    [
      'the last option beside one it emptied',
      newPlan,
      (plan) => [...emptied(plan, 1), removeOption(2)],
      0,
      2,
    ],
    [
      'both options of one meal, while another is built again',
      newPlan,
      () => [
        removeOption(2),
        removeOption(1),
        removeOption(2, 1),
        removeOption(1, 1),
        add(1, foodA),
      ],
      1,
      1,
    ],
  ])('refuses to remove %s, and stores nothing', async (_name, make, list, mealIndex, option) => {
    const plan = await make();
    const before = await stored(plan);
    const refused = { ok: false, error: { code: 'LAST_OPTION', mealIndex, option } };
    expect(await save(plan, list(plan))).toEqual(refused);
    expect(await check(plan, list(plan), shownOf(plan))).toEqual(refused);
    expect(await save(plan, list(plan), shownOf(plan))).toEqual(refused);
    expect(await stored(plan)).toEqual(before);
  });

  it('removes an option while another meal has no food yet', async () => {
    const made = await newPlan();
    await db
      .delete(s.mealPlanItems)
      .where(and(eq(s.mealPlanItems.planId, made.plan.id), eq(s.mealPlanItems.mealIndex, 1)));
    const plan = await read(made.plan.id);
    expect((await check(plan, [removeOption(2)], shownOf(plan))).ok).toBe(true);
    const saved = await save(plan, [removeOption(2)], shownOf(plan));
    if (!saved.ok) throw new Error(JSON.stringify(saved.error));
    expect(optionOf(saved.value, 0, 2)).toEqual([]);
    expect(saved.value.items.filter((i) => i.mealIndex === 1)).toEqual([]);
  });

  it('refuses to copy an option to the others when a meal has no food in it', async () => {
    const plan = await newPlan();
    expect((await save(plan, emptied(plan, 1), shownOf(plan))).ok).toBe(true);
    const before = await stored(plan);
    expect(
      await patchPlan(db, principal(), plan.plan.id, [{ op: 'apply-day-to-week', day: 1 }]),
    ).toEqual({ ok: false, error: { code: 'LAST_OPTION', mealIndex: 0, option: 2 } });
    expect(await stored(plan)).toEqual(before);
  });

  it('gives added foods increasing positions within their option, over several saves', async () => {
    const plan = await newPlan();
    expect((await save(plan, [add(1, foodA), add(1, foodB), add(2, foodA)])).ok).toBe(true);
    expect((await save(plan, [add(1, foodA)])).ok).toBe(true);
    const now = await read(plan.plan.id);
    expect(
      optionOf(now, 0, 1)
        .slice(-3)
        .map((i) => [i.foodId, i.position]),
    ).toEqual([
      [foodA, 99],
      [foodB, 100],
      [foodA, 101],
    ]);
    expect(optionOf(now, 0, 2).at(-1)).toMatchObject({ foodId: foodA, position: 99 });
  });

  it.each([
    ['a usual amount', 180],
    ['the largest amount', 3000],
  ])('adds by energy what adding, saving and swapping gives, from %s', async (_name, grams) => {
    const foods = await db.select({ id: s.foods.id }).from(s.foods);
    const from = await save(await newPlan(), [add(1, foodA, grams)]);
    if (!from.ok) throw new Error(JSON.stringify(from.error));
    const source = optionOf(from.value, 0, 1).at(-1);
    if (!source) throw new Error('nothing added');
    for (const { id: foodId } of foods) {
      const swapped = await check(from.value, [{ op: 'swap', itemId: source.id, foodId }]);
      const added = await check(from.value, [
        { op: 'remove', itemId: source.id },
        {
          op: 'add',
          day: 1,
          mealIndex: 0,
          mealSlot: 'breakfast',
          foodId,
          kcal: source.macros.kcal,
        },
      ]);
      if (!swapped.ok || !added.ok) throw new Error('a check was refused');
      expect(contentOf(added.value.items)).toEqual(contentOf(swapped.value.items));
    }
  });

  it('keeps added foods in the order sent after an amount of one changes', async () => {
    const plan = await newPlan();
    expect((await save(plan, [add(1, foodA), add(1, foodB), add(1, foodA)])).ok).toBe(true);
    const now = await read(plan.plan.id);
    const added = optionOf(now, 0, 1).slice(-3);
    expect(added.map((i) => i.foodId)).toEqual([foodA, foodB, foodA]);
    const [first] = added;
    if (!first) throw new Error('nothing added');
    const change: CheckableOp = { op: 'set-portion', itemId: first.id, portionGrams: 99 };
    expect((await save(now, [change])).ok).toBe(true);
    expect((await read(plan.plan.id)).items.map((i) => i.id)).toEqual(now.items.map((i) => i.id));
  });

  it('checks without storing anything, and answers what the save then stores', async () => {
    const plan = await newPlan();
    const before = await stored(plan);
    const checked = await check(plan, wholeList(plan), shownOf(plan));
    if (!checked.ok) throw new Error(JSON.stringify(checked.error));
    expect(await stored(plan)).toEqual(before);

    const saved = await save(plan, wholeList(plan), shownOf(plan));
    if (!saved.ok) throw new Error(JSON.stringify(saved.error));
    expect(checked.value.plan).toEqual(saved.value.plan);
    expect(contentOf(checked.value.items)).toEqual(contentOf(saved.value.items));
    expect(checked.value.drift).toEqual(await planDriftReport(db, saved.value, manifest.aiConfig));
  });
});
