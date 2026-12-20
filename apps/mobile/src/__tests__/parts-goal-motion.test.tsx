import { renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import type * as Reanimated from 'react-native-reanimated';
import { Easing, ReduceMotion, withTiming } from 'react-native-reanimated';
import { useGdGoalLook } from '@gymos/app/glass-deck/gd-goal/use-gd-goal-look.native';
import { buildPaceControlView } from '@gymos/app/lib/pace-control';
import { GD_BEZIER, GD_MS, tamaguiConfig, TamaguiProvider } from '@gymos/ui';

// Reanimated's jest mock settles every animation at once; spy on its timing and its bezier to read the motion.
jest.mock('react-native-reanimated', () => {
  const actual = jest.requireActual<typeof Reanimated>('react-native-reanimated');
  return {
    ...actual,
    withTiming: jest.fn(actual.withTiming),
    Easing: { ...actual.Easing, bezier: jest.fn(actual.Easing.bezier) },
  };
});

const body = { sex: 'M', ageYears: 30, heightCm: 175, weightKg: 75, activity: 1.55 } as const;
const suggested = buildPaceControlView({ ...body, preset: 'LOSE', rate: 'STANDARD' });
const floor = buildPaceControlView({ ...body, preset: 'LOSE', rate: 'STANDARD', targetKcal: 900 });
const wrapper = ({ children }: { children: ReactNode }) => (
  <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
    {children}
  </TamaguiProvider>
);
type Pace = typeof suggested;
const draw = () =>
  renderHook(
    ({ pace }: { pace: Pace }) =>
      useGdGoalLook({ pace, preset: 'LOSE', weightUnit: 'kg', emptyHint: 'hint' }),
    { initialProps: { pace: suggested }, wrapper },
  );

describe('the Goal warning icon pop (shared 9.42, 10.10)', () => {
  it('runs one progress over 420 ms on the control curve stand-in, not cut by the system setting', async () => {
    const { rerender } = await draw();
    jest.clearAllMocks();
    await rerender({ pace: floor });
    const pop = jest
      .mocked(withTiming)
      .mock.calls.filter(([, cfg]) => cfg?.duration === GD_MS.release);
    expect(pop).toHaveLength(1);
    expect(pop[0]?.[0]).toBe(1);
    expect(pop[0]?.[1]?.reduceMotion).toBe(ReduceMotion.Never);
    expect(jest.mocked(Easing.bezier)).toHaveBeenCalledWith(...GD_BEZIER.controlFallback);
  });
});
