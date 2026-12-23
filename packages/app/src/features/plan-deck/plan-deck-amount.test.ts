import { describe, expect, it } from 'vitest';
import type { PortionUnit } from '@gymos/contracts';
import { amountText, portionGrams, startAmount, stepped } from './plan-deck-amount';

const unit = (
  name: string,
  grams: number,
  step: number,
  max: number | null = null,
): PortionUnit => ({
  name,
  grams,
  step,
  max,
  maxGrams: max === null ? null : max * grams,
});
const g = unit('g', 1, 10);
const cup = unit('cup', 158, 0.25, 2);

describe('one press of + or − (5.8, O490)', () => {
  it('moves by the unit’s step and stops at one step and at the most for one meal', () => {
    expect(stepped(1, cup, 1)).toBe(1.25);
    expect(stepped(0.5, cup, -1)).toBe(0.25);
    expect(stepped(0.25, cup, -1)).toBeNull();
    expect(stepped(1.75, cup, 1)).toBe(2);
    expect(stepped(2, cup, 1)).toBeNull();
  });
  it('comes down from an amount above the most', () => {
    expect(stepped(2.5, cup, -1)).toBe(2.25);
  });
  it('moves 10 g in grams, and with no most stops at the server’s limit', () => {
    expect(stepped(4.2, g, 1)).toBe(14.2);
    expect(stepped(15, g, -1)).toBeNull();
    expect(stepped(2995, g, 1)).toBeNull();
    expect(stepped(12, unit('bowl', 250, 0.5), 1)).toBeNull();
  });
});

describe('what is sent and where a picked food starts', () => {
  it('grams to one decimal place', () => {
    expect(portionGrams(0.25, unit('cup', 245, 0.25))).toBe(61.3);
    expect(portionGrams(120, g)).toBe(120);
  });
  it('one serving, else 100 g (17.7)', () => {
    expect(startAmount(cup)).toBe(1);
    expect(startAmount(g)).toBe(100);
  });
});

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
    expect(amountText(food, amount, { name })).toBe(words);
  });
});
