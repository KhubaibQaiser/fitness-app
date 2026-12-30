import { afterEach, describe, expect, it, vi } from 'vitest';
import { formatAdherence, isAdherenceRating } from './adherence';
import { CHECK_NUMBER_NOTE, formatPhone } from './phone';
import {
  formatBodyWeight,
  formatCircumference,
  formatHeight,
  formatWeightChange,
  weightText,
} from './units';

const NBSP = ' ';
const MINUS = '−';

describe('units, from stored metric and the coach preference (bug 7)', () => {
  it('formats weight in kg or lb', () => {
    expect(formatBodyWeight(84.53, 'kg')).toBe(`84.5${NBSP}kg`);
    expect(formatBodyWeight(84.5, 'lb')).toBe(`186.3${NBSP}lb`);
    expect(formatBodyWeight(88, 'kg')).toBe(`88.0${NBSP}kg`);
    expect(formatBodyWeight(77.04, 'kg')).toBe(`77.0${NBSP}kg`);
    expect(formatBodyWeight(120.2, 'lb')).toBe(`265.0${NBSP}lb`);
  });

  it('keeps every decimal of a weight in a sentence', () => {
    expect(weightText(88, { weight: 'kg' })).toBe('88.0 kg');
    expect(weightText(0.5, { weight: 'lb' }, 2)).toBe('1.10 lb');
  });

  it('signs a change and never prints "−0.0" (bug 13)', () => {
    expect(formatWeightChange(-1.24, 'kg')).toBe(`${MINUS}1.2${NBSP}kg`);
    expect(formatWeightChange(0.4, 'kg')).toBe(`+0.4${NBSP}kg`);
    expect(formatWeightChange(-45, 'kg')).toBe(`${MINUS}45.0${NBSP}kg`);
    expect(formatWeightChange(50, 'lb')).toBe(`+110.2${NBSP}lb`);
    expect(formatWeightChange(-0.04, 'kg')).toBe(`0${NBSP}kg`);
    expect(formatWeightChange(0.02, 'lb')).toBe(`0${NBSP}lb`);
  });

  it('formats height in cm or ft-in, and circumference in cm or in', () => {
    expect(formatHeight(175, 'cm')).toBe(`175${NBSP}cm`);
    expect(formatHeight(175, 'ft_in')).toBe(`5${NBSP}ft 9${NBSP}in`);
    expect(formatCircumference(81.28, 'cm')).toBe(`81.3${NBSP}cm`);
    expect(formatCircumference(81.28, 'in')).toBe(`32${NBSP}in`);
  });

  it('throws on an unknown unit or a non-number', () => {
    // Exercise runtime validation for callers that pass units without TypeScript's checks.
    expect(() => {
      Reflect.apply(formatBodyWeight, undefined, [80, 'stone']);
    }).toThrow(/Unknown unit/);
    expect(() => {
      Reflect.apply(formatHeight, undefined, [175, 'm']);
    }).toThrow(/Unknown unit/);
    expect(() => {
      Reflect.apply(formatCircumference, undefined, [80, 'mm']);
    }).toThrow(/Unknown unit/);
    expect(() => formatBodyWeight(Number.NaN, 'kg')).toThrow(/not a number/);
  });
});

describe('adherence in words (bug 3)', () => {
  it('maps the engine 1 to 5', () => {
    expect([1, 2, 3, 4, 5].map(formatAdherence)).toEqual([
      'Off plan',
      'A few days',
      'About half',
      'Most days',
      'Every day',
    ]);
  });

  it('throws on anything else, including a percentage', () => {
    for (const bad of [0, 6, 3.5, 80, Number.NaN]) {
      expect(isAdherenceRating(bad)).toBe(false);
      expect(() => formatAdherence(bad)).toThrow(/1 to 5/);
    }
  });
});

describe('phone display (bug 16)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows a stored number in international format', () => {
    expect(formatPhone('+923001234567')).toEqual({ text: '+92 300 1234567', checkNumber: false });
  });

  it('shows an unparseable number raw, flags it and logs, never silently', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(formatPhone('0300-CALL-ME')).toEqual({ text: '0300-CALL-ME', checkNumber: true });
    expect(warn).toHaveBeenCalledOnce();
    expect(String(warn.mock.calls[0]?.[0])).not.toContain('0300');
    expect(CHECK_NUMBER_NOTE).toBe('Check number');
  });
});
