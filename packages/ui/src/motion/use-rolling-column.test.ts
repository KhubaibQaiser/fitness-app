import type * as React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { rollOffset } from './rolling-number-columns';
import { useRollingColumn } from './use-rolling-column.native';

// Reanimated stand-ins: one persistent shared value per column, and a withTiming that records its
// target and, like Reanimated's own jest mock, jumps straight to it. Effects run on every call,
// which is what React does here: each call below changes the effect's dependencies.
const reanimated = vi.hoisted(() => ({
  offset: { value: Number.NaN },
  created: 0,
  targets: [] as number[],
}));

vi.mock('react', async (original) => ({
  ...(await original<typeof React>()),
  useEffect: (effect: () => void) => effect(),
}));

vi.mock('react-native-reanimated', () => ({
  Easing: { bezier: () => 'ink' },
  useSharedValue: (initial: number) => {
    if (reanimated.created === 0) reanimated.offset.value = initial;
    reanimated.created += 1;
    return reanimated.offset;
  },
  withTiming: (target: number) => {
    reanimated.targets.push(target);
    return target;
  },
  useAnimatedStyle: (style: () => unknown) => style(),
}));

const LINE = 20;
const roll = (digit: number) => useRollingColumn(digit, LINE, true, 140);

describe('useRollingColumn: a change during a roll', () => {
  beforeEach(() => {
    reanimated.offset.value = Number.NaN;
    reanimated.created = 0;
    reanimated.targets = [];
  });

  it('retargets the same shared value to the latest digit, with no queue and nothing dropped', () => {
    roll(1);
    roll(3); // lands while the first roll would still be running
    roll(9);
    expect(reanimated.targets.slice(1)).toEqual([rollOffset(3, LINE), rollOffset(9, LINE)]);
    expect(reanimated.offset.value).toBe(rollOffset(9, LINE));
  });

  it('swaps without a timing when the roll is off (reduced motion or not caused by the coach)', () => {
    useRollingColumn(4, LINE, false, 140);
    useRollingColumn(7, LINE, false, 140);
    expect(reanimated.targets).toEqual([]);
    expect(reanimated.offset.value).toBe(rollOffset(7, LINE));
  });

  it('drives the column with a transform only', () => {
    expect(roll(2)).toEqual({ transform: [{ translateY: rollOffset(2, LINE) }] });
  });
});
