import { describe, expect, it } from 'vitest';
import { startGrams, stepped } from './plan-deck-amount';

describe('an amount step in grams (5.8, shared 9.52)', () => {
  it('moves 10 g and stops at one step and at the server limit', () => {
    expect(stepped(60, 1)).toBe(70);
    expect(stepped(20, -1)).toBe(10);
    expect(stepped(10, -1)).toBeNull();
    expect(stepped(15, -1)).toBeNull();
    expect(stepped(2995, 1)).toBeNull();
  });
  it('keeps a tenth of a gram exact', () => {
    expect(stepped(4.2, 1)).toBe(14.2);
    expect(stepped(34.2, -1)).toBe(24.2);
  });
});

describe('a picked food starts at (17.7)', () => {
  it('its first serving unit, else 100 g', () => {
    expect(startGrams({ servingUnits: [{ grams: 158 }, { grams: 40 }] })).toBe(158);
    expect(startGrams({ servingUnits: [] })).toBe(100);
  });
});
