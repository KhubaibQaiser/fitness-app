import { renderHook } from '@testing-library/react-native';
import type * as Reanimated from 'react-native-reanimated';
import { ReduceMotion, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { useNotFoundDeal } from '@gymos/app/features/not-found/use-not-found-deal.native';
import { GD_MS, GD_SPRINGS } from '@gymos/ui';

/**
 * Native X1 (inbox design.md 7.9, 7.10): every part of the 404's deal tells Reanimated not to cut it for the
 * system setting (`ReduceMotion.Never`, as PR 566's accordion), because the screen picks the reduced motion
 * itself; reduced, the area fades over 120 ms. (A Reduce Motion read that arrives after mount seats every part;
 * Reanimated's jest mock rebuilds shared values on every render, so that path is not observable here.)
 */

jest.mock('react-native-reanimated', () => {
  const actual = jest.requireActual<typeof Reanimated>('react-native-reanimated');
  return {
    ...actual,
    withSpring: jest.fn(actual.withSpring),
    withTiming: jest.fn(actual.withTiming),
    withDelay: jest.fn(actual.withDelay),
  };
});
const mockMotion = { reduced: false };
jest.mock('@gymos/ui', () => ({
  ...jest.requireActual<object>('@gymos/ui'),
  useReducedMotion: () => mockMotion.reduced,
}));

const NEVER = ReduceMotion.Never;
beforeEach(() => {
  jest.clearAllMocks();
  mockMotion.reduced = false;
});

describe('the 404 deal never leaves the cut to the system setting', () => {
  it('deals eight parts at 0 to 380 ms, every delay, spring and timing ReduceMotion.Never', async () => {
    await renderHook(() => useNotFoundDeal(128));
    expect(jest.mocked(withDelay).mock.calls.map(([d, , rm]) => [d, rm])).toEqual([
      [0, NEVER],
      [60, NEVER],
      [80, NEVER],
      [150, NEVER],
      [220, NEVER],
      [300, NEVER],
      [340, NEVER],
      [380, NEVER],
    ]);
    const springs = jest.mocked(withSpring).mock.calls.map(([, cfg]) => cfg);
    expect(springs).toEqual(Array(5).fill({ ...GD_SPRINGS.layout, reduceMotion: NEVER }));
    const cards = jest
      .mocked(withTiming)
      .mock.calls.map(([, cfg]) => [cfg?.duration, cfg?.reduceMotion]);
    expect(cards).toEqual(Array(3).fill([GD_MS.card, NEVER]));
  });

  it('reduced: no delays, the area fades over 120 ms and the system setting does not cut it', async () => {
    mockMotion.reduced = true;
    await renderHook(() => useNotFoundDeal(128));
    expect(jest.mocked(withDelay)).not.toHaveBeenCalled();
    const fades = jest
      .mocked(withTiming)
      .mock.calls.map(([to, cfg]) => [to, cfg?.duration, cfg?.reduceMotion]);
    expect(fades).toEqual([[1, GD_MS.reduced, NEVER]]);
  });
});
