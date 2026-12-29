import { describe, expect, it } from 'vitest';
import type { PlanItem, PortionUnit } from '@gymos/contracts';
import {
  NO_CHANGES,
  planOps,
  withAdded,
  withAmount,
  withoutFood,
  withoutOption,
  withSwap,
  type PlanChanges,
} from './plan-deck-changes';
import { rebase } from './plan-deck-changes-rebase';

const G: PortionUnit = { name: 'g', grams: 1, step: 10, max: null, maxGrams: null };
const food = (id: string) => ({ id, name: id, unit: G });
const item = (id: string, over: Partial<PlanItem> = {}) =>
  ({
    id,
    day: 1,
    mealIndex: 0,
    mealSlot: 'breakfast',
    foodId: `food-${id}`,
    portionGrams: 100,
    unit: G,
    amount: 100,
    position: 0,
    ...over,
  }) as PlanItem;
const base = [item('a'), item('a2'), item('b', { day: 2 })];
const at = (option: number) => ({ mealIndex: 0, mealSlot: 'breakfast' as const, option });
const amount = (c: PlanChanges, id: string, n: number) => withAmount(c, base, id, n, G);
const add = (c: PlanChanges, id: string, option = 1) => withAdded(c, at(option), food(id), 100);
const none = (c: PlanChanges) => c;
const rice = item('real-rice', { foodId: 'rice', position: 9 });
const built = item('real-rice', { foodId: 'rice', day: 3, position: 9 });

type Step = (c: PlanChanges) => PlanChanges;
const rows: [string, Step, PlanItem[], Step, object[]][] = [
  ['nothing newer', (c) => amount(c, 'a', 110), base, none, []],
  [
    'a newer amount of the same food',
    (c) => amount(c, 'a', 110),
    base,
    (c) => amount(c, 'a', 120),
    [{ op: 'set-portion', itemId: 'a', portionGrams: 120 }],
  ],
  [
    'an amount taken back to what it was before the save',
    (c) => amount(c, 'a', 110),
    [item('a', { portionGrams: 110 })],
    (c) => amount(c, 'a', 100),
    [{ op: 'set-portion', itemId: 'a', portionGrams: 100 }],
  ],
  [
    'an amount taken back, then a swap: the swap keeps the energy of that amount',
    (c) => amount(c, 'a', 110),
    [item('a', { portionGrams: 110 })],
    (c) => withSwap(amount(c, 'a', 100), 'a', food('egg'), null),
    [
      { op: 'set-portion', itemId: 'a', portionGrams: 100 },
      { op: 'swap', itemId: 'a', foodId: 'egg' },
    ],
  ],
  [
    'an amount after a saved swap',
    (c) => withSwap(c, 'a', food('egg'), null),
    [item('a', { foodId: 'egg' })],
    (c) => amount(c, 'a', 50),
    [{ op: 'set-portion', itemId: 'a', portionGrams: 50 }],
  ],
  [
    'another swap after a saved swap',
    (c) => withSwap(c, 'a', food('egg'), null),
    [item('a', { foodId: 'egg' })],
    (c) => withSwap(c, 'a', food('milk'), null),
    [{ op: 'swap', itemId: 'a', foodId: 'milk' }],
  ],
  [
    'a removed food stays removed, a newer removal waits',
    (c) => amount(c, 'a', 110),
    base,
    (c) => withoutFood(c, 'a'),
    [{ op: 'remove', itemId: 'a' }],
  ],
  [
    'an added food goes by its real id',
    (c) => add(c, 'rice'),
    [...base, rice],
    (c) => amount(c, 'new-1', 150),
    [{ op: 'set-portion', itemId: 'real-rice', portionGrams: 150 }],
  ],
  [
    'an added food removed since',
    (c) => add(c, 'rice'),
    [...base, rice],
    (c) => withoutFood(c, 'new-1'),
    [{ op: 'remove', itemId: 'real-rice' }],
  ],
  [
    'an added food swapped since keeps the energy the check gave',
    (c) => add(c, 'rice'),
    [...base, rice],
    (c) => withSwap(amount(c, 'new-1', 200), 'new-1', food('potato'), 520),
    [
      { op: 'remove', itemId: 'real-rice' },
      { op: 'add', day: 1, mealIndex: 0, mealSlot: 'breakfast', foodId: 'potato', kcal: 520 },
    ],
  ],
  [
    'a food added since',
    (c) => add(c, 'rice'),
    [...base, rice],
    (c) => add(c, 'egg', 2),
    [{ op: 'add', day: 2, mealIndex: 0, mealSlot: 'breakfast', foodId: 'egg', portionGrams: 100 }],
  ],
  [
    'an option built, saved, then removed',
    (c) => add(c, 'rice', 3),
    [...base, built],
    (c) => withoutOption(c, base, at(3)),
    [{ op: 'remove-option', mealIndex: 0, option: 3 }],
  ],
  [
    'an option removed before the save and one after it',
    (c) => withoutOption(add(c, 'rice', 3), base, at(1)),
    [item('b', { day: 1 }), item('real-rice', { foodId: 'rice', day: 2, position: 9 })],
    (c) => withoutOption(c, base, at(1)),
    [{ op: 'remove-option', mealIndex: 0, option: 1 }],
  ],
  [
    'an option built and removed since leaves nothing',
    (c) => amount(c, 'a', 110),
    base,
    (c) => withoutOption(add(c, 'egg', 3), base, at(3)),
    [],
  ],
];

describe('the newer changes on top of a save that arrived without an answer', () => {
  it.each(rows)('%s', (_name, before, answer, since, ops) => {
    const sent = before(NO_CHANGES);
    const next = rebase({ list: since(sent), sent, base, answer });
    expect(next === null ? null : planOps(next.list)).toEqual(ops);
  });
  it('gives the page the real id of an added food', () => {
    const sent = add(NO_CHANGES, 'rice');
    const next = rebase({ list: sent, sent, base, answer: [...base, rice] });
    expect(next?.ids.get('new-1')).toBe('real-rice');
  });
  it('gives up when a removed option would have to come back', () => {
    const sent = withoutOption(NO_CHANGES, base, at(2));
    expect(rebase({ list: NO_CHANGES, sent, base, answer: base.slice(0, 2) })).toBeNull();
  });
  it('gives up on an answer that is not the one of the sent list', () => {
    expect(
      rebase({ list: NO_CHANGES, sent: NO_CHANGES, base, answer: [...base, rice] }),
    ).toBeNull();
  });
  it('counts a removed option once, also for the save after it', () => {
    const sent = withoutOption(NO_CHANGES, base, at(1));
    const answer = [item('b', { day: 1 })];
    expect(rebase({ list: amount(sent, 'b', 110), sent, base, answer })?.list.drops).toEqual([]);
  });
  it('gives up when a removed food would have to come back', () => {
    const sent = withoutFood(NO_CHANGES, 'a');
    expect(rebase({ list: NO_CHANGES, sent, base, answer: base.slice(1) })).toBeNull();
  });
});
