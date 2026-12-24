import { describe, expect, it } from 'vitest';
import { sameShownOption, sameShownPlan } from './plan-shown';

const rice = { id: 'row-1', foodId: 'rice' };
const egg = { id: 'row-2', foodId: 'egg' };

describe('sameShownOption', () => {
  it.each([
    ['the same foods in another order', [egg, rice], [rice, egg], true],
    ['two empty lists', [], [], true],
    ['a swapped food in the same row', [rice], [{ ...rice, foodId: 'egg' }], false],
    ['the same foods in other rows', [rice], [{ ...rice, id: 'row-9' }], false],
    ['one food more', [rice], [rice, egg], false],
    ['one food less', [rice, egg], [rice], false],
    ['one row shown twice', [rice, rice], [rice, egg], false],
  ])('%s', (_name, shown, items, same) => {
    expect(sameShownOption(shown, items)).toBe(same);
  });
});

describe('sameShownPlan', () => {
  const riceRow = { ...rice, portionGrams: 33.3 };
  const eggRow = { ...egg, portionGrams: 50 };
  const plan = [riceRow, eggRow];
  it.each([
    ['the same plan in another order', [eggRow, riceRow], true],
    [
      'an amount the column stores as the same',
      [{ ...riceRow, portionGrams: 33.333 }, eggRow],
      true,
    ],
    ['an amount a tenth of a gram apart', [{ ...riceRow, portionGrams: 33.4 }, eggRow], false],
    ['a swapped food', [{ ...riceRow, foodId: 'egg' }, eggRow], false],
    ['one food less', [riceRow], false],
    ['one row shown twice', [riceRow, riceRow], false],
  ])('%s', (_name, shown, same) => {
    expect(sameShownPlan(shown, plan)).toBe(same);
  });
});
