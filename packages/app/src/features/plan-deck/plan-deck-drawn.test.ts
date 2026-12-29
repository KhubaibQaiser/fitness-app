import { describe, expect, it } from 'vitest';
import type { Food, PlanDrift, PlanItem } from '@gymos/contracts';
import {
  NO_CHANGES,
  withAdded,
  withAmount,
  withoutFood,
  withoutOption,
  withSwap,
  type PlanChanges,
} from './plan-deck-changes';
import { drawnPlan } from './plan-deck-drawn';

const G = { name: 'g', grams: 1, step: 10, max: null, maxGrams: null };
const item = (id: string, day: number, over: Partial<PlanItem> = {}): PlanItem => ({
  id,
  day,
  mealIndex: 0,
  mealSlot: 'breakfast',
  mealName: 'x',
  foodName: `food ${id}`,
  foodId: `f-${id}`,
  portionGrams: 100,
  unit: G,
  amount: 100,
  macros: { kcal: 200, proteinG: 1, fatG: 1, carbsG: 1 },
  macrosSource: 'food_db',
  prepNotes: null,
  position: 0,
  ...over,
});
const BASE = [item('a', 1), item('b', 1, { position: 1 }), item('c', 2), item('d', 3)];
const drift: PlanDrift = {
  planId: 'p1',
  kcalTolerancePct: 5,
  macroTolerancePct: 5,
  options: [1, 2, 3].map((option) => ({
    mealIndex: 0,
    mealSlot: 'breakfast' as const,
    option,
    aboutKcal: 500,
    kcal: option * 100,
    proteinG: 1,
    fatG: 1,
    carbsG: 1,
    fiberG: 1,
    empty: false,
    offPct: 0,
    inRange: true,
  })),
  optionsInRange: 3,
  allergens: { solvedWith: [], checkedAgainst: [], conflicts: [] },
  ruleConflicts: [],
};
const egg: Food = {
  id: 'f-egg',
  name: 'egg',
  nameUr: null,
  foodGroup: 'protein',
  per100g: { kcal: 140, proteinG: 13, fatG: 10, carbsG: 0, fiberG: 0 },
  allergenTags: [],
  servingUnits: [],
  unit: { ...G, name: 'egg', grams: 50, step: 1 },
};
const draw = (list: PlanChanges, checked = NO_CHANGES, items: PlanItem[] = BASE) =>
  drawnPlan({ list, checked, base: BASE, page: { items, drift } });
const food = (plan: ReturnType<typeof drawnPlan>, id: string) =>
  plan.foods.find((f) => f.id === id);
const step = withAmount(NO_CHANGES, BASE, 'a', 110, G);

describe('the plan the page draws while changes wait (O798)', () => {
  it('with no changes it is the plan the server sent', () => {
    const plan = draw(NO_CHANGES);
    expect(plan.foods.map((f) => [f.id, f.amount, f.kcal, f.isOpen])).toEqual(
      ['a', 'b', 'c', 'd'].map((id) => [id, 100, 200, false]),
    );
    expect(plan.open.size).toBe(0);
    expect(plan.drift).toEqual(drift);
  });
  it('a new amount shows at once beside the last energy, and its option is open', () => {
    const plan = draw(step);
    expect(food(plan, 'a')).toMatchObject({ amount: 110, kcal: 200, isOpen: true });
    expect(food(plan, 'b')).toMatchObject({ isOpen: false });
    expect([...plan.open]).toEqual(['0.1']);
  });
  it('once its check has answered the numbers are the server’s and nothing is open', () => {
    const told = BASE.map((i) =>
      i.id === 'a' ? { ...i, amount: 110, macros: { ...i.macros, kcal: 220 } } : i,
    );
    const plan = draw(step, step, told);
    expect(food(plan, 'a')).toMatchObject({ amount: 110, kcal: 220, isOpen: false });
    expect(plan.open.size).toBe(0);
  });
  it('a swapped food has no amount and no energy until the check has answered', () => {
    const plan = draw(withSwap(NO_CHANGES, 'a', egg, 200));
    expect(food(plan, 'a')).toMatchObject({
      foodId: 'f-egg',
      foodName: 'egg',
      amount: null,
      kcal: null,
      isOpen: true,
    });
  });
  it('an added food shows its first serving and no energy', () => {
    const list = withAdded(NO_CHANGES, { mealIndex: 0, mealSlot: 'breakfast', option: 2 }, egg, 1);
    expect(food(draw(list), 'new-1')).toMatchObject({
      day: 2,
      amount: 1,
      kcal: null,
      isOpen: true,
      position: 2,
    });
  });
  it('a removed food is gone, and its option is open until the check has answered', () => {
    const list = withoutFood(NO_CHANGES, 'a');
    expect(food(draw(list), 'a')).toBeUndefined();
    expect([...draw(list).open]).toEqual(['0.1']);
    expect(draw(list, list, BASE.slice(1)).open.size).toBe(0);
  });
  it('the plan was stored after the last check: its foods show, and only options whose foods differ are open', () => {
    const old = BASE.map((i) => (i.id === 'a' ? { ...i, amount: 90 } : i));
    const plan = draw(NO_CHANGES, NO_CHANGES, old);
    expect(food(plan, 'a')).toMatchObject({ amount: 100, isOpen: false });
    expect([...plan.open]).toEqual(['0.1']);
    const without = draw(
      NO_CHANGES,
      NO_CHANGES,
      BASE.filter((i) => i.id !== 'c'),
    );
    expect([...without.open]).toEqual(['0.2']);
    expect(without.drift.options.map((o) => o.option)).toEqual([1, 3]);
  });
  it('a removed option moves the ones after it and their numbers up', () => {
    const plan = draw(withoutOption(NO_CHANGES, BASE, { mealIndex: 0, option: 2 }));
    expect(plan.foods.map((f) => [f.id, f.day])).toEqual([
      ['a', 1],
      ['b', 1],
      ['d', 2],
    ]);
    expect(plan.drift.options.map((o) => [o.option, o.kcal])).toEqual([
      [1, 100],
      [2, 300],
    ]);
  });
});
