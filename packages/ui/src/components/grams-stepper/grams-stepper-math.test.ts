import { describe, expect, it } from 'vitest';
import { describedByIds, nativeHint } from '../field-css';
import { gramsFromText, stepGrams } from './grams-stepper-math';

describe('grams stepper (F5, O66)', () => {
  it('steps 10 g from a typed value, keeping what was typed', () => {
    expect(stepGrams(137, -1)).toEqual({ grams: 127, haptic: 'step' });
    expect(stepGrams(137, 1)).toEqual({ grams: 147, haptic: 'step' });
  });

  it('stays at 0 g with the bound tick, so the decrease button never needs disabling', () => {
    expect(stepGrams(0, -1)).toEqual({ grams: 0, haptic: 'bound' });
    expect(stepGrams(4, -1)).toEqual({ grams: 0, haptic: 'bound' });
  });

  it('reads empty or stray text as 0 g', () => {
    expect(gramsFromText('')).toBe(0);
    expect(gramsFromText('150 g')).toBe(150);
  });
});

describe('field description (O66)', () => {
  const ids = { unit: 'u', error: 'e', hint: 'h' };

  it('reads the unit first, then the error or the helper', () => {
    expect(describedByIds(ids, { unit: 'kg', error: null, hint: 'Last weigh-in' })).toBe('u h');
    expect(describedByIds(ids, { unit: 'kg', error: 'Enter a weight', hint: 'x' })).toBe('u e');
    expect(describedByIds(ids, { error: null, hint: null })).toBe('');
  });

  it('gives native the same description as its hint', () => {
    expect(nativeHint({ unit: 'kg', error: null, hint: 'Last weigh-in' })).toBe(
      'kg. Last weigh-in',
    );
    expect(nativeHint({ error: null, hint: null })).toBeUndefined();
  });
});
