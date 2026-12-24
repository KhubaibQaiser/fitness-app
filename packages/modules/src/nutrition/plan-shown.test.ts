import { describe, expect, it } from 'vitest';
import { sameShownOption } from './plan-shown';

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
