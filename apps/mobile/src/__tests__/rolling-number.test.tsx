import { renderHook } from '@testing-library/react-native';
import type * as React from 'react';
import type * as Reanimated from 'react-native-reanimated';
import { withTiming } from 'react-native-reanimated';
import { rollOffset } from '../../../../packages/ui/src/motion/rolling-number-columns';
import { useReducedMotion } from '../../../../packages/ui/src/motion/use-reduced-motion';
import { useRollingColumn } from '../../../../packages/ui/src/motion/use-rolling-column.native';
import { useRollingNumberState } from '../../../../packages/ui/src/motion/use-rolling-number-state';

jest.mock('react-native-reanimated', () => {
  const actual = jest.requireActual<typeof Reanimated>('react-native-reanimated');
  const { useState } = jest.requireActual<typeof React>('react');
  return {
    ...actual,
    withTiming: jest.fn(actual.withTiming),
    // The default Jest mock allocates a new shared value on each render.
    useSharedValue(initial: number) {
      const [offset] = useState(() => ({ value: initial }));
      return offset;
    },
  };
});

jest.mock('../../../../packages/ui/src/motion/use-reduced-motion', () => ({
  useReducedMotion: jest.fn(),
}));

const LINE = 20;
const timing = jest.mocked(withTiming);
const reducedMotion = jest.mocked(useReducedMotion);

function useColumn({ digit, roll }: { digit: number; roll: boolean }) {
  return useRollingColumn(digit, LINE, roll, 140);
}

function useNumberState(value: number) {
  return useRollingNumberState(value, String, true);
}

beforeEach(() => {
  jest.clearAllMocks();
  reducedMotion.mockReturnValue(false);
});

describe('the native rolling column', () => {
  it('retargets from the in-flight offset to the latest digit without queueing', async () => {
    const { result, rerender } = await renderHook(useColumn, {
      initialProps: { digit: 1, roll: true },
    });
    timing.mockClear();
    const inFlightOffset = rollOffset(2, LINE);
    timing.mockReturnValueOnce(inFlightOffset);

    await rerender({ digit: 3, roll: true });
    await rerender({ digit: 9, roll: true });
    expect(result.current).toEqual({ transform: [{ translateY: inFlightOffset }] });

    await rerender({ digit: 9, roll: true });
    expect(timing.mock.calls.map(([target]) => target)).toEqual([
      rollOffset(3, LINE),
      rollOffset(9, LINE),
    ]);
    expect(result.current).toEqual({ transform: [{ translateY: rollOffset(9, LINE) }] });
  });

  it('swaps without timing when rolling is off', async () => {
    const { result, rerender } = await renderHook(useColumn, {
      initialProps: { digit: 4, roll: false },
    });
    await rerender({ digit: 7, roll: false });
    await rerender({ digit: 7, roll: false });
    expect(timing).not.toHaveBeenCalled();
    expect(result.current).toEqual({ transform: [{ translateY: rollOffset(7, LINE) }] });
  });
});

describe('the rolling number change wash', () => {
  it('gives no wash on mount or on a re-render with the same value', async () => {
    reducedMotion.mockReturnValue(true);
    const { result, rerender } = await renderHook(useNumberState, { initialProps: 128 });
    expect(result.current.washKey).toBe(0);
    await rerender(128);
    expect(result.current.washKey).toBe(0);
  });

  it('gives no wash when reduced motion switches on and the value stays the same', async () => {
    const { result, rerender } = await renderHook(useNumberState, { initialProps: 128 });
    expect(result.current.washKey).toBe(0);
    reducedMotion.mockReturnValue(true);
    await rerender(128);
    expect(result.current.washKey).toBe(0);
    expect(result.current.roll).toBe(false);
    await rerender(128);
    expect(result.current.washKey).toBe(0);
  });

  it('gives one wash per new value under reduced motion and rolls when motion is on', async () => {
    reducedMotion.mockReturnValue(true);
    const { result, rerender } = await renderHook(useNumberState, { initialProps: 128 });
    await rerender(129);
    expect(result.current.washKey).toBe(1);
    await rerender(129);
    expect(result.current.washKey).toBe(1);
    await rerender(200);
    expect(result.current.washKey).toBe(2);
    reducedMotion.mockReturnValue(false);
    await rerender(201);
    expect(result.current.washKey).toBe(2);
    expect(result.current.roll).toBe(true);
  });
});
