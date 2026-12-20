import { renderHook } from '@testing-library/react-native';
import type * as Reanimated from 'react-native-reanimated';
import { ReduceMotion, withSpring, withTiming } from 'react-native-reanimated';
import { useGdAccordionItem } from '@gymos/app/glass-deck/gd-accordion/use-gd-accordion-item.native';
import { GD_MS, GD_SPRINGS } from '@gymos/ui';

// Reanimated's jest mock settles every animation at once; spy on its builders to read the motion asked for.
jest.mock('react-native-reanimated', () => {
  const actual = jest.requireActual<typeof Reanimated>('react-native-reanimated');
  return {
    ...actual,
    withSpring: jest.fn(actual.withSpring),
    withTiming: jest.fn(actual.withTiming),
  };
});

const springs = () => jest.mocked(withSpring).mock.calls.map(([to, cfg]) => [to, cfg]);
const timing = () =>
  jest.mocked(withTiming).mock.calls.map(([to, cfg]) => [to, cfg?.duration, cfg?.reduceMotion]);
// The app picks the reduced motion itself, so Reanimated must never cut it again (`ReduceMotion.Never`).
const NEVER = ReduceMotion.Never;
const layout = { ...GD_SPRINGS.layout, reduceMotion: NEVER };
const control = { ...GD_SPRINGS.control, reduceMotion: NEVER };
beforeEach(() => jest.clearAllMocks());

describe('the native accordion item motion (shared 9.40)', () => {
  it('opens on the layout spring, fades over 240 ms on ease and turns 180° on the control spring', async () => {
    const { rerender } = await renderHook(
      ({ on }: { on: boolean }) => useGdAccordionItem(on, false),
      {
        initialProps: { on: false },
      },
    );
    jest.clearAllMocks();
    await rerender({ on: true });
    expect(springs()).toEqual([
      [1, layout],
      [180, control],
    ]);
    expect(timing()).toEqual([[1, GD_MS.move, NEVER]]);
  });

  it('closes the same way, reversed', async () => {
    const { rerender } = await renderHook(
      ({ on }: { on: boolean }) => useGdAccordionItem(on, false),
      {
        initialProps: { on: true },
      },
    );
    jest.clearAllMocks();
    await rerender({ on: false });
    expect(springs()).toEqual([
      [0, layout],
      [0, control],
    ]);
    expect(timing()).toEqual([[0, GD_MS.move, NEVER]]);
  });

  it('reduced motion: no fold and no turn, a 120 ms fade that the system setting does not cut (9.40, 10.6)', async () => {
    const { rerender } = await renderHook(
      ({ on }: { on: boolean }) => useGdAccordionItem(on, true),
      {
        initialProps: { on: false },
      },
    );
    jest.clearAllMocks();
    await rerender({ on: true });
    expect(springs()).toEqual([]);
    expect(timing()).toEqual([[1, GD_MS.reduced, NEVER]]);
  });
});
