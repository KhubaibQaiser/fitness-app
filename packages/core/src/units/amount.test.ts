import { describe, expect, it } from 'vitest';
import { amountText } from './amount';

describe('an amount in words', () => {
  it.each([
    ['Basmati rice', 1, 'cup', '1 cup'],
    ['Basmati rice', 0.25, 'cup', '¼ cup'],
    ['Basmati rice', 1.5, 'cup', '1½ cups'],
    ['Basmati rice', 2.53, 'cup', '2.53 cups'],
    ['Olive oil', 1.5, 'tbsp', '1½ tbsp'],
    ['Lassi', 2, 'glass', '2 glasses'],
    ['Aloo sabzi', 60, 'g', '60 g'],
    ['Egg (whole, boiled)', 2, 'piece', '2'],
    ['Roti (whole wheat)', 1.5, 'roti', '1½'],
  ])('%s, %s %s: %s', (food, amount, name, words) => {
    expect(amountText(food, amount, { name })).toBe(words.replace(' ', '\u00a0'));
  });
});
