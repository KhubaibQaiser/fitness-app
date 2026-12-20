import { renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import type * as Reanimated from 'react-native-reanimated';
import {
  Easing,
  ReduceMotion,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useAccountFold } from '@gymos/app/features/account/use-account-fold.native';
import { useAccountRise } from '@gymos/app/features/account/use-account-rise.native';
import { useAccountSecurity } from '@gymos/app/features/account/use-account-security.native';
import { ThemeModeProvider } from '@gymos/platform';
import { GD_MS, GD_SPRINGS, tamaguiConfig, TamaguiProvider } from '@gymos/ui';

/**
 * Native A3 (Account 7.1, 7.3, 7.8, 7.9): every animation tells Reanimated not to cut it for the system setting
 * (`ReduceMotion.Never`, as PR 566's accordion), because the screen picks the reduced motion itself; the 240 ms
 * opacity changes run on CSS `ease`, the reduced 120 ms fades on `linear`.
 */

// Reanimated's jest mock settles every animation at once; spy on its builders to read the motion asked for.
jest.mock('react-native-reanimated', () => {
  const actual = jest.requireActual<typeof Reanimated>('react-native-reanimated');
  return {
    ...actual,
    withSpring: jest.fn(actual.withSpring),
    withTiming: jest.fn(actual.withTiming),
    withDelay: jest.fn(actual.withDelay),
    withSequence: jest.fn(actual.withSequence),
  };
});
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const NEVER = ReduceMotion.Never;
const layout = { ...GD_SPRINGS.layout, reduceMotion: NEVER };
const timings = () =>
  jest
    .mocked(withTiming)
    .mock.calls.map(([to, cfg]) => [
      to,
      cfg?.duration,
      cfg?.easing === undefined ? 'none' : cfg.easing === Easing.linear ? 'linear' : 'ease',
      cfg?.reduceMotion,
    ]);
const Providers = ({ children }: { children: ReactNode }) => (
  <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
    <ThemeModeProvider>{children}</ThemeModeProvider>
  </TamaguiProvider>
);
beforeEach(() => jest.clearAllMocks());

describe('Account motion never leaves the cut to the system setting', () => {
  it('the rise: a sequence, a delay of index × 40 and the layout spring, all ReduceMotion.Never', async () => {
    await renderHook(() => useAccountRise(2, true, false));
    expect(jest.mocked(withSequence).mock.calls[0]?.[0]).toBe(NEVER);
    expect(jest.mocked(withDelay).mock.calls).toEqual([[80, expect.anything(), NEVER]]);
    expect(jest.mocked(withSpring).mock.calls).toEqual([[1, layout]]);
    expect(timings()).toEqual([[0, 0, 'none', NEVER]]);
  });

  it('the rise, reduced: a 120 ms linear fade the system setting does not cut', async () => {
    await renderHook(() => useAccountRise(2, true, true));
    expect(jest.mocked(withSequence).mock.calls[0]?.[0]).toBe(NEVER);
    expect(jest.mocked(withSpring)).not.toHaveBeenCalled();
    expect(timings()).toEqual([
      [0, 0, 'none', NEVER],
      [1, GD_MS.reduced, 'linear', NEVER],
    ]);
  });

  it('a fold: the layout spring and a 240 ms opacity on ease; reduced, a cut and a 120 ms linear fade', async () => {
    const view = await renderHook(
      ({ open, reduced }: { open: boolean; reduced: boolean }) => useAccountFold(open, reduced),
      {
        initialProps: { open: false, reduced: false },
      },
    );
    jest.clearAllMocks();
    await view.rerender({ open: true, reduced: false });
    expect(jest.mocked(withSpring).mock.calls).toEqual([[1, layout]]);
    expect(timings()).toEqual([[1, GD_MS.move, 'ease', NEVER]]);
    jest.clearAllMocks();
    await view.rerender({ open: false, reduced: true });
    expect(jest.mocked(withSpring)).not.toHaveBeenCalled();
    expect(timings()).toEqual([[0, GD_MS.reduced, 'linear', NEVER]]);
  });

  it('Sign out dims to .8 over 240 ms on ease', async () => {
    const view = await renderHook(({ busy }: { busy: boolean }) => useAccountSecurity(busy), {
      initialProps: { busy: false },
      wrapper: Providers,
    });
    jest.clearAllMocks();
    await view.rerender({ busy: true });
    expect(timings()).toEqual([[0.8, GD_MS.move, 'ease', NEVER]]);
  });
});
