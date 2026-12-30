import { describe, expect, it } from 'vitest';
import {
  floorPosition,
  keyStep,
  labelRows,
  ltrIsolate,
  paceHaptic,
  paceMessage,
  paceRange,
  stopAtFloor,
} from './pace-floor';
import { snapToTick } from './pace-slider-math';

// LOSE views shaped like `buildPaceControlView` (packages/app/src/lib/pace-control.ts): the track runs
// from TDEE down to 800 kcal, stops at about 90, 80 and 75% of TDEE, and the floor is 1,500 kcal.
const lose = (tdee: number) => ({
  min: 800,
  max: tdee,
  invert: true,
  floor: 1500,
  ticks: [
    { value: Math.round(tdee * 0.9), label: 'Gentle' },
    { value: Math.round(tdee * 0.8), label: 'Standard' },
    { value: Math.max(1500, Math.round(tdee * 0.75)), label: 'Aggressive' },
  ],
});
// Real views from `buildPaceControlView` (M, 30 y, 180 cm, 70 kg, activity 1.375).
const REAL = {
  LOSE: { min: 800, max: 2310, floor: 1500 },
  MAINTAIN: { min: 2125, max: 2495, floor: 1500 },
  GAIN: { min: 2310, max: 3003, floor: 1500 },
};

describe('pace slider floor (F5, O66)', () => {
  it('stops the thumb at the floor; the coach cannot go past it', () => {
    expect(stopAtFloor(1400, 2400, 1200, 1500)).toEqual({ kcal: 1500, atFloor: true });
    expect(stopAtFloor(1890, 2400, 1200, 1500)).toEqual({ kcal: 1890, atFloor: false });
    expect(paceRange(2400, 1200, 1500)).toEqual({ lo: 1500, hi: 2400 });
    expect(paceRange(2400, 1200, undefined)).toEqual({ lo: 1200, hi: 2400 });
  });

  it('ticks on a named stop and gives the bound tick at the floor', () => {
    expect(paceHaptic(1900, 1890, [2140, 1890, 1640], 1500)).toBe('select');
    expect(paceHaptic(1525, 1500, [2140, 1890, 1640], 1500)).toBe('bound');
    expect(paceHaptic(1800, 1775, [2140, 1890, 1640], 1500)).toBeNull();
    expect(paceHaptic(1500, 1500, [], 1500)).toBeNull();
  });

  it('isolates a number and its unit for right-to-left text', () => {
    expect(ltrIsolate('1,500 kcal')).toBe('⁦1,500 kcal⁩');
  });
});

describe('pace slider keys (review B4)', () => {
  it.each([2000, 2400, 3000])('steps 25 kcal off a named stop at TDEE %i, both ways', (tdee) => {
    const view = lose(tdee);
    const standard = view.ticks[1]?.value ?? 0;
    // Faster (lower kcal, rightwards on a deficit track) and slower, each one step off the stop.
    expect(keyStep(standard, 1, 25, view)).toBe(standard - 25);
    expect(keyStep(standard, -1, 25, view)).toBe(standard + 25);
    expect(keyStep(standard - 25, 1, 25, view)).toBe(standard - 50);
    expect(keyStep(standard, 1, 100, view)).toBe(standard - 100);
  });

  it('snaps only a pointer: the old key path snapped back to the stop at TDEE 2400 and 3000', () => {
    for (const tdee of [2400, 3000]) {
      const view = lose(tdee);
      const standard = view.ticks[1]?.value ?? 0;
      expect(snapToTick(standard - 25, view.ticks, view.min, view.max)).toBe(standard);
      expect(keyStep(standard, 1, 25, view)).not.toBe(standard);
    }
  });

  it('stops a key at the floor', () => {
    expect(keyStep(1510, 1, 25, lose(2000))).toBe(1500);
    expect(keyStep(1500, 1, 25, lose(2000))).toBe(1500);
  });
});

describe('pace slider floor marker (review B5)', () => {
  it('draws the floor on a LOSE track, and nowhere on MAINTAIN or GAIN', () => {
    const { LOSE, MAINTAIN, GAIN } = REAL;
    expect(floorPosition(LOSE.floor, LOSE.max, LOSE.min, true)).toBeCloseTo(
      (2310 - 1500) / (2310 - 800),
    );
    expect(floorPosition(MAINTAIN.floor, MAINTAIN.min, MAINTAIN.max, false)).toBeNull();
    expect(floorPosition(GAIN.floor, GAIN.min, GAIN.max, false)).toBeNull();
    expect(floorPosition(undefined, LOSE.min, LOSE.max, true)).toBeNull();
  });
});

describe('pace slider messages (review B6 and B7)', () => {
  const base = {
    floor: 1500,
    floorInRange: true,
    floorText: '1,500 kcal',
    furthestLabel: 'Aggressive',
  } as const;

  it('shows the floor as the field error, at it or below it', () => {
    expect(paceMessage({ ...base, value: 1500, warning: 'none' })).toEqual({
      kind: 'error',
      text: 'At the floor. A faster pace would put the target under 1,500 kcal a day.',
    });
    expect(paceMessage({ ...base, value: 1100, warning: 'floor' })?.kind).toBe('error');
  });

  // Review 2, non-blocking 3: on GAIN and MAINTAIN the view clamps the value up into its range, so only
  // its "floor" warning shows the target went under; main's message must not be lost.
  it.each([
    ['GAIN', 2310],
    ['MAINTAIN', 2125],
  ])(
    'keeps main’s "below the minimum" error on %s, where the value is clamped',
    (_preset, value) => {
      expect(paceMessage({ ...base, floorInRange: false, value, warning: 'floor' })).toEqual({
        kind: 'error',
        text: 'Below the 1,500 kcal minimum for this client. Not recommended.',
      });
    },
  );

  it('names no number when the view warns "floor" without a floor (review 3, non-blocking 2)', () => {
    expect(
      paceMessage({
        ...base,
        floor: undefined,
        floorInRange: false,
        value: 2310,
        warning: 'floor',
      }),
    ).toEqual({
      kind: 'error',
      text: 'Below the calorie minimum for this client. Not recommended.',
    });
  });

  it('keeps main’s "beyond" and "custom" warnings', () => {
    expect(paceMessage({ ...base, value: 1600, warning: 'beyond' })).toEqual({
      kind: 'warning',
      text: 'Beyond the recommended Aggressive pace. Review with the client.',
    });
    expect(paceMessage({ ...base, value: 1777, warning: 'custom' })).toEqual({
      kind: 'note',
      text: 'Custom pace. The floor for this client is 1,500 kcal a day.',
    });
    expect(paceMessage({ ...base, floorInRange: false, value: 2600, warning: 'custom' })).toEqual({
      kind: 'note',
      text: 'Custom pace',
    });
  });

  it('drops a stop label to a second row when it would print over its neighbour', () => {
    // Real LOSE stops (70 kg view): Gentle 0.15, Standard 0.31, Aggressive 0.38 of the track.
    expect(labelRows([0.15, 0.31, 0.38])).toEqual([0, 0, 1]);
    expect(labelRows([0.1, 0.5, 0.9])).toEqual([0, 0, 0]);
    expect(labelRows([0.38, 0.31, 0.15])).toEqual([1, 0, 0]);
  });

  it('otherwise draws the helper naming the floor, and nothing when the floor is off the track', () => {
    expect(paceMessage({ ...base, value: 1890, warning: 'none' })).toEqual({
      kind: 'hint',
      text: 'The floor for this client is 1,500 kcal a day.',
    });
    expect(paceMessage({ ...base, floorInRange: false, value: 2541, warning: 'none' })).toBeNull();
    expect(
      paceMessage({ ...base, floorInRange: false, value: 2900, warning: 'beyond' })?.kind,
    ).toBe('warning');
  });
});
