import { describe, expect, it } from 'vitest';
import type { PlanDrift, PlanItem, PortionUnit } from '@gymos/contracts';
import {
  canRemove,
  dropOption,
  NO_CHANGES,
  placeAdded,
  planOps,
  refusedPlace,
  sameFoods,
  withAdded,
  withAmount,
  withoutFood,
  withoutOption,
  withoutRefused,
  withSwap,
  type PlanChanges,
} from './plan-deck-changes';

const G: PortionUnit = { name: 'g', grams: 1, step: 10, max: null, maxGrams: null };
const PIECE: PortionUnit = { name: 'piece', grams: 50, step: 1, max: 4, maxGrams: 200 };
const food = (id: string, unit = G) => ({ id, name: id, unit });
const item = (id: string, over: Partial<PlanItem> = {}): PlanItem => ({
  id,
  day: 1,
  mealIndex: 0,
  mealSlot: 'breakfast',
  mealName: 'x',
  foodId: `food-${id}`,
  foodName: id,
  portionGrams: 100,
  unit: G,
  amount: 100,
  macros: { kcal: 260, proteinG: 1, fatG: 1, carbsG: 1 },
  macrosSource: 'food_db',
  prepNotes: null,
  position: 0,
  ...over,
});
const A = item('a');
const B = item('b', { day: 2 });
const C = item('c', { day: 3 });
const saved = [A, item('a2', { position: 1 }), B, C];
const at = (option: number, mealIndex = 0) => ({
  mealIndex,
  mealSlot: 'breakfast' as const,
  option,
});
const add = (c: PlanChanges, id: string, option = 1, unit = G) =>
  withAdded(c, at(option), food(id, unit), unit === G ? 100 : 1);
const addOp = (foodId: string, day: number, how: object = { portionGrams: 100 }) => ({
  op: 'add',
  day,
  mealIndex: 0,
  mealSlot: 'breakfast',
  foodId,
  ...how,
});
const amount = (c: PlanChanges, id: string, n: number, unit = G) =>
  withAmount(c, saved, id, n, unit);

describe('the net change (spec 2.4)', () => {
  const rows: [string, (c: PlanChanges) => PlanChanges, object[]][] = [
    [
      'an amount changed several times',
      (c) => amount(amount(c, 'a', 110), 'a', 120),
      [{ op: 'set-portion', itemId: 'a', portionGrams: 120 }],
    ],
    ['an amount back at the saved one', (c) => amount(amount(c, 'a', 110), 'a', 100), []],
    [
      'a food added, then its amount changed',
      (c) => amount(add(c, 'egg', 1, PIECE), 'new-1', 3, PIECE),
      [addOp('egg', 1, { portionGrams: 150 })],
    ],
    [
      'a food added, then swapped',
      (c) => withSwap(add(c, 'rice'), 'new-1', food('potato'), 259.7),
      [addOp('potato', 1, { kcal: 259.7 })],
    ],
    [
      'a food added, swapped, then its amount changed',
      (c) => amount(withSwap(add(c, 'rice'), 'new-1', food('potato'), 259.7), 'new-1', 350),
      [addOp('potato', 1, { portionGrams: 350 })],
    ],
    ['a food added, then removed', (c) => withoutFood(add(c, 'rice'), 'new-1'), []],
    [
      'a saved food swapped, then its amount changed',
      (c) => amount(withSwap(c, 'a', food('potato'), 260), 'a', 350),
      [
        { op: 'swap', itemId: 'a', foodId: 'potato' },
        { op: 'set-portion', itemId: 'a', portionGrams: 350 },
      ],
    ],
    [
      'an amount changed, then the food swapped: the swap keeps the changed energy',
      (c) => withSwap(amount(c, 'a', 150), 'a', food('potato'), 390),
      [
        { op: 'set-portion', itemId: 'a', portionGrams: 150 },
        { op: 'swap', itemId: 'a', foodId: 'potato' },
      ],
    ],
    [
      'an amount, a swap, an amount: only the last amount counts',
      (c) => amount(withSwap(amount(c, 'a', 150), 'a', food('potato'), 390), 'a', 200),
      [
        { op: 'swap', itemId: 'a', foodId: 'potato' },
        { op: 'set-portion', itemId: 'a', portionGrams: 200 },
      ],
    ],
    [
      'amount, swap, amount, swap: what came before the last amount goes, except its food',
      (c) =>
        withSwap(
          amount(withSwap(amount(c, 'a', 150), 'a', food('potato'), 390), 'a', 200),
          'a',
          food('bread'),
          200,
        ),
      [
        { op: 'swap', itemId: 'a', foodId: 'potato' },
        { op: 'set-portion', itemId: 'a', portionGrams: 200 },
        { op: 'swap', itemId: 'a', foodId: 'bread' },
      ],
    ],
    [
      'a saved food swapped twice',
      (c) => withSwap(withSwap(c, 'a', food('potato'), 260), 'a', food('bread'), 260),
      [{ op: 'swap', itemId: 'a', foodId: 'bread' }],
    ],
    [
      'a saved food changed, then removed',
      (c) => withoutFood(withSwap(c, 'a', food('potato'), 260), 'a'),
      [{ op: 'remove', itemId: 'a' }],
    ],
    [
      'an option built by hand, then removed',
      (c) => withoutOption(add(add(c, 'rice', 4), 'egg', 4), saved, at(4)),
      [],
    ],
    [
      'a saved option removed, with changes to its foods',
      (c) => withoutOption(add(amount(c, 'b', 120), 'rice', 2), saved, at(2)),
      [{ op: 'remove-option', mealIndex: 0, option: 2 }],
    ],
  ];
  it.each(rows)('%s', (_name, change, ops) => {
    expect(planOps(change(NO_CHANGES))).toEqual(ops);
  });
  it('refuses a swap of an added food whose energy nobody gave', () => {
    expect(() => withSwap(add(NO_CHANGES, 'rice'), 'new-1', food('potato'), null)).toThrow(
      'no energy',
    );
  });
});

describe('the order (spec 2.4)', () => {
  it('saved foods, then removed options highest first, then added foods by option', () => {
    let c = add(add(NO_CHANGES, 'late', 3), 'first', 1);
    c = add(c, 'second', 1);
    c = withoutOption(c, saved, at(2));
    c = withoutFood(c, 'a');
    expect(planOps(c)).toEqual([
      { op: 'remove', itemId: 'a' },
      { op: 'remove-option', mealIndex: 0, option: 2 },
      addOp('first', 1),
      addOp('second', 1),
      addOp('late', 2),
    ]);
  });
  it('A, B and C, B removed and a new one built: the new one is option 3', () => {
    const c = add(withoutOption(NO_CHANGES, saved, at(2)), 'rice', 3);
    expect(planOps(c)).toEqual([
      { op: 'remove-option', mealIndex: 0, option: 2 },
      addOp('rice', 3),
    ]);
  });
  it('only A, removed, and three built: options 1, 2 and 3', () => {
    let c = add(NO_CHANGES, 'x', 2);
    c = withoutOption(c, [A], at(1));
    c = add(add(c, 'y', 2), 'z', 3);
    expect(planOps(c)).toEqual([
      { op: 'remove-option', mealIndex: 0, option: 1 },
      addOp('x', 1),
      addOp('y', 2),
      addOp('z', 3),
    ]);
  });
  it('two removed one after the other go by their saved numbers, highest first', () => {
    const c = withoutOption(withoutOption(NO_CHANGES, saved, at(1)), saved, at(2));
    expect(planOps(c)).toEqual([
      { op: 'remove-option', mealIndex: 0, option: 3 },
      { op: 'remove-option', mealIndex: 0, option: 1 },
    ]);
  });
  it('a saved option emptied while an added food waits is filled again under its number', () => {
    const c = withoutFood(add(NO_CHANGES, 'rice', 2), 'b');
    expect(planOps(c)).toEqual([{ op: 'remove', itemId: 'b' }, addOp('rice', 2)]);
  });
  it('leaves the options of another meal alone', () => {
    const c = withoutOption(add(NO_CHANGES, 'rice', 3), [...saved, item('l', { mealIndex: 1 })], {
      mealIndex: 1,
      option: 1,
    });
    expect(planOps(c)).toEqual([
      { op: 'remove-option', mealIndex: 1, option: 1 },
      addOp('rice', 3),
    ]);
  });
});

describe('an option always keeps a food (the server refuses a gap)', () => {
  const taken = add(NO_CHANGES, 'rice', 2);
  const rows: [string, PlanChanges, PlanChanges, string, boolean][] = [
    ['one of two saved foods', NO_CHANGES, NO_CHANGES, 'a', true],
    ['the only saved food', NO_CHANGES, NO_CHANGES, 'b', false],
    ['the last after the other was removed', withoutFood(NO_CHANGES, 'a'), NO_CHANGES, 'a2', false],
    ['a saved food beside an added one the check took', taken, taken, 'b', true],
    ['a saved food beside an added one not checked yet', taken, NO_CHANGES, 'b', false],
    [
      'the added food once the saved one is removed',
      withoutFood(taken, 'b'),
      taken,
      'new-1',
      false,
    ],
    [
      'the only food of an option built by hand',
      add(NO_CHANGES, 'x', 4),
      NO_CHANGES,
      'new-1',
      false,
    ],
    [
      'the only food of an option that moved up',
      withoutOption(NO_CHANGES, saved, at(1)),
      NO_CHANGES,
      'c',
      false,
    ],
  ];
  it.each(rows)('%s', (_name, list, checked, id, can) => {
    expect(canRemove(list, checked, saved, id)).toBe(can);
  });
});

describe('a change the check refused', () => {
  it('goes, and the changes beside it stay', () => {
    const taken = amount(NO_CHANGES, 'b', 120);
    const asked = amount(withSwap(taken, 'a', food('peanut'), 260), 'b', 130);
    expect(planOps(withoutRefused(asked, taken, saved, 'peanut'))).toEqual([
      { op: 'set-portion', itemId: 'b', portionGrams: 130 },
    ]);
    expect(withoutRefused(add(taken, 'peanut'), taken, saved, 'peanut')).toEqual({
      ...taken,
      next: 2,
    });
  });
  it('an added food swapped for a refused one is the first food again', () => {
    const taken = add(NO_CHANGES, 'rice');
    const asked = withSwap(taken, 'new-1', food('peanut'), 260);
    expect(planOps(withoutRefused(asked, taken, saved, 'peanut'))).toEqual(planOps(taken));
  });
  it('the first food comes back under the number its option has now', () => {
    const taken = add(NO_CHANGES, 'rice', 3);
    const swapped = withSwap(taken, 'new-1', food('peanut'), 260);
    const asked = withoutOption(swapped, saved, at(1));
    expect(planOps(withoutRefused(asked, taken, saved, 'peanut'))).toEqual([
      { op: 'remove-option', mealIndex: 0, option: 1 },
      addOp('rice', 2),
    ]);
  });
  it('an option it empties leaves no gap: the options after it move up', () => {
    const asked = add(add(add(NO_CHANGES, 'peanut', 2), 'rice', 3), 'egg', 1);
    expect(planOps(withoutRefused(asked, NO_CHANGES, [A], 'peanut'))).toEqual([
      addOp('egg', 1),
      addOp('rice', 2),
    ]);
  });
  it('an option that still has a food keeps its number', () => {
    const asked = add(add(add(NO_CHANGES, 'peanut', 2), 'egg', 2), 'rice', 3);
    expect(planOps(withoutRefused(asked, NO_CHANGES, [A], 'peanut'))).toEqual([
      addOp('egg', 2),
      addOp('rice', 3),
    ]);
  });
  it('a meal left without an option gets its removed one back', () => {
    const asked = withoutOption(add(NO_CHANGES, 'peanut', 2), [A], at(1));
    expect(planOps(withoutRefused(asked, NO_CHANGES, [A], 'peanut'))).toEqual([]);
  });
  it('a refused food that stood in for a saved one gives it back, unless an earlier food was taken', () => {
    const swapped = add(withoutFood(NO_CHANGES, 'a'), 'peanut');
    const asked = { ...swapped, added: swapped.added.map((a) => ({ ...a, insteadOf: 'a' })) };
    expect(planOps(withoutRefused(asked, NO_CHANGES, saved, 'peanut'))).toEqual([]);
    const taken = { ...asked, added: asked.added.map((a) => ({ ...a, food: food('rice') })) };
    expect(planOps(withoutRefused(asked, taken, saved, 'peanut'))).toEqual(planOps(taken));
  });
  it('never leaves a meal without a food', () => {
    const asked = add(withoutFood(NO_CHANGES, 'a'), 'peanut', 1);
    expect(planOps(withoutRefused(asked, NO_CHANGES, [A], 'peanut'))).toEqual([]);
  });
  it('of several removed options, the last one comes back', () => {
    let asked = withoutOption(NO_CHANGES, saved, at(3));
    asked = withoutOption(asked, saved, at(1));
    asked = withoutOption(add(asked, 'peanut', 2), saved, at(1));
    expect(planOps(withoutRefused(asked, NO_CHANGES, saved, 'peanut'))).toEqual([
      { op: 'remove-option', mealIndex: 0, option: 3 },
      { op: 'remove-option', mealIndex: 0, option: 1 },
    ]);
  });
  it('keeps a food that was taken before, and says where it stands', () => {
    const c = add(withSwap(NO_CHANGES, 'b', food('egg'), 260), 'peanut', 3);
    expect(withoutRefused(c, c, saved, 'peanut')).toBe(c);
    expect(refusedPlace(c, saved, 'peanut')).toEqual({ id: 'new-1', mealIndex: 0, option: 3 });
    expect(refusedPlace(c, saved, 'egg')).toEqual({ id: 'b', mealIndex: 0, option: 2 });
    expect(refusedPlace(c, saved, 'milk')).toBeNull();
  });
  it('counts the removed options before it', () => {
    const c = withoutOption(withSwap(NO_CHANGES, 'c', food('egg'), 260), saved, at(1));
    expect(refusedPlace(c, saved, 'egg')).toEqual({ id: 'c', mealIndex: 0, option: 2 });
  });
});

describe('the answer of the check', () => {
  it('gives each added food the page its own id, by meal, option and order', () => {
    const c = add(add(add(NO_CHANGES, 'rice', 2), 'rice', 1), 'rice', 1);
    const answer = [
      ...saved,
      item('t3', { foodId: 'rice', position: 100 }),
      item('t2', { foodId: 'rice', position: 99 }),
      item('t1', { foodId: 'rice', day: 2, position: 99 }),
    ];
    expect(
      placeAdded(answer, saved, c)
        ?.slice(4)
        .map((i) => i.id),
    ).toEqual(['new-3', 'new-2', 'new-1']);
  });
  it('is no answer to this list when it holds a food the list does not', () => {
    expect(placeAdded([...saved, item('t1')], saved, NO_CHANGES)).toBeNull();
  });
  it('is the same plan only with the same foods, amounts and places', () => {
    expect(sameFoods([B, A], [A, B])).toBe(true);
    expect(sameFoods([A], [A, B])).toBe(false);
    expect(sameFoods([A], [{ ...A, portionGrams: 110 }])).toBe(false);
    expect(sameFoods([A], [{ ...A, foodId: 'egg' }])).toBe(false);
    expect(sameFoods([A], [{ ...A, day: 2 }])).toBe(false);
  });
});

describe('an option taken off the page', () => {
  it('moves the later options up and changes no number', () => {
    const entry = (option: number, kcal: number) =>
      ({ mealIndex: 0, option, kcal }) as PlanDrift['options'][number];
    const none = { conflicts: [], solvedWith: [], checkedAgainst: [] };
    const drift = {
      options: [entry(1, 10), entry(2, 20), entry(3, 30)],
      allergens: none,
      ruleConflicts: [],
    } as unknown as PlanDrift;
    const page = dropOption({ items: saved, drift }, at(2));
    expect(page.items.map((i) => [i.id, i.day])).toEqual([
      ['a', 1],
      ['a2', 1],
      ['c', 2],
    ]);
    expect(page.drift.options).toEqual([entry(1, 10), entry(2, 30)]);
  });
});
