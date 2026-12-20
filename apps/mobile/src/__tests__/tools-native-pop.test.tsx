import { renderHook } from '@testing-library/react-native';
import type * as Reanimated from 'react-native-reanimated';
import { Easing, ReduceMotion, withSequence, withTiming } from 'react-native-reanimated';
import { useToolsNativePop } from '@gymos/app/features/tools-deck/use-tools-native-pop.native';
import { GD_BEZIER, GD_MS } from '@gymos/ui';

// Reanimated's jest mock settles every animation at once; spy on its timing and its bezier to read the motion.
jest.mock('react-native-reanimated', () => {
  const actual = jest.requireActual<typeof Reanimated>('react-native-reanimated');
  return {
    ...actual,
    withTiming: jest.fn(actual.withTiming),
    withSequence: jest.fn(actual.withSequence),
    Easing: { ...actual.Easing, bezier: jest.fn(actual.Easing.bezier) },
  };
});

const draw = (reduced: boolean) =>
  renderHook(({ k }: { k: string | null }) => useToolsNativePop(k, reduced), {
    initialProps: { k: null },
  });

describe("the hero icon's pop (Tools .pop, shared 10.10)", () => {
  it('pops to 1.16 at 35% of 420 ms and back, each part on the control curve stand-in', async () => {
    const { rerender } = await draw(false);
    await rerender({ k: 'alertflag' });
    const calls = jest
      .mocked(withTiming)
      .mock.calls.map(([to, cfg]) => [to, cfg?.duration, cfg?.reduceMotion]);
    const up = Math.round(GD_MS.release * 0.35);
    expect(calls).toEqual([
      [1.16, up, ReduceMotion.Never],
      [1, GD_MS.release - up, ReduceMotion.Never],
    ]);
    expect(jest.mocked(Easing.bezier)).toHaveBeenCalledWith(...GD_BEZIER.controlFallback);
    // The sequence takes its own reduced motion first; the app picks it (10.6).
    expect(jest.mocked(withSequence).mock.calls[0]?.[0]).toBe(ReduceMotion.Never);
  });

  it('does not pop under reduced motion', async () => {
    jest.clearAllMocks();
    const { rerender } = await draw(true);
    await rerender({ k: 'alertflag' });
    expect(withTiming).not.toHaveBeenCalled();
  });
});
