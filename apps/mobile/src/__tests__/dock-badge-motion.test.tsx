import { renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import type * as Reanimated from 'react-native-reanimated';
import { ReduceMotion, withSequence, withTiming } from 'react-native-reanimated';
import { useGdDockBadge } from '@gymos/app/glass-deck/use-gd-dock-badge.native';
import { ThemeModeProvider } from '@gymos/platform';
import { tamaguiConfig, TamaguiProvider } from '@gymos/ui';

/**
 * Native I4 (shared 9.3, 10.10): the Inbox count pops when the number rises, as a `withSequence` of 147 and 273
 * ms (35% of 420 ms), every animation `ReduceMotion.Never`; a first count, a fall, a leave and reduced motion
 * do not pop.
 */

const mockReduced = { on: false };
jest.mock('@gymos/ui', () => ({
  ...jest.requireActual<object>('@gymos/ui'),
  useReducedMotion: () => mockReduced.on,
}));
// Reanimated's jest mock settles every animation at once; spy on its builders to read the motion asked for.
jest.mock('react-native-reanimated', () => {
  const actual = jest.requireActual<typeof Reanimated>('react-native-reanimated');
  return {
    ...actual,
    withTiming: jest.fn(actual.withTiming),
    withSequence: jest.fn(actual.withSequence),
  };
});
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const Providers = ({ children }: { children: ReactNode }) => (
  <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
    <ThemeModeProvider>{children}</ThemeModeProvider>
  </TamaguiProvider>
);
type Props = { badge: string | null };
const mount = (badge: string | null) =>
  renderHook((props: Props) => useGdDockBadge(props.badge), {
    wrapper: Providers,
    initialProps: { badge },
  });
const NEVER = ReduceMotion.Never;
beforeEach(() => {
  jest.clearAllMocks();
  mockReduced.on = false;
});

describe('the dock count pop', () => {
  it('a rising number pops: a sequence of 147 then 273 ms, all ReduceMotion.Never', async () => {
    const { rerender } = await mount('3');
    expect(withSequence).not.toHaveBeenCalled();
    await rerender({ badge: '4' });
    expect(withSequence).toHaveBeenCalledTimes(1);
    expect(jest.mocked(withSequence).mock.calls[0]?.[0]).toBe(NEVER);
    const segments = jest
      .mocked(withTiming)
      .mock.calls.map(([to, cfg]) => [to, Math.round(cfg?.duration ?? 0), cfg?.reduceMotion]);
    expect(segments).toContainEqual([1.16, 147, NEVER]);
    expect(segments).toContainEqual([1, 273, NEVER]);
    for (const [, cfg] of jest.mocked(withTiming).mock.calls) expect(cfg?.reduceMotion).toBe(NEVER);
  });

  it('a first count, a fall and a leave do not pop', async () => {
    const { rerender } = await mount(null);
    await rerender({ badge: '3' });
    await rerender({ badge: '2' });
    await rerender({ badge: null });
    expect(withSequence).not.toHaveBeenCalled();
  });

  it('reduced motion fades over 120 ms and does not pop', async () => {
    mockReduced.on = true;
    const { rerender } = await mount('3');
    await rerender({ badge: '4' });
    expect(withSequence).not.toHaveBeenCalled();
    expect(jest.mocked(withTiming).mock.calls.every(([, cfg]) => cfg?.duration === 120)).toBe(true);
  });
});
