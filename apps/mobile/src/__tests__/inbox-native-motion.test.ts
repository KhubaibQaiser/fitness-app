import type * as Reanimated from 'react-native-reanimated';
import {
  ReduceMotion,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import {
  inboxArmedPop,
  inboxArrive,
  inboxEnter,
  inboxLeave,
  inboxTrayFade,
  inboxTrayHeight,
} from '@gymos/app/features/inbox/inbox-native-motion.native';
import { GD_MS, GD_SPRINGS } from '@gymos/ui';

/**
 * Native I4 (Inbox 7.1, 7.3, 7.6, 7.10): every animation tells Reanimated not to cut it for the system setting
 * (`ReduceMotion.Never`) because the screen picks the reduced motion itself; the entrance steps 28 ms apart on
 * the layout spring; a re-flow's arrival waits 150 ms; the tray's height waits 70 ms.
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

const NEVER = ReduceMotion.Never;
beforeEach(() => jest.clearAllMocks());

const everyAnimationIsNever = () => {
  for (const [, cfg] of jest.mocked(withTiming).mock.calls) expect(cfg?.reduceMotion).toBe(NEVER);
  for (const [, cfg] of jest.mocked(withSpring).mock.calls) expect(cfg?.reduceMotion).toBe(NEVER);
  for (const [, , reduce] of jest.mocked(withDelay).mock.calls) expect(reduce).toBe(NEVER);
};

describe('the Inbox list motion', () => {
  it('the entrance: item i waits i x 28 ms and runs on the layout spring', () => {
    inboxEnter(3)(undefined as never);
    const waits = jest.mocked(withDelay).mock.calls.map(([wait]) => wait);
    expect(waits).toEqual([84, 84, 84]);
    expect(jest.mocked(withSpring).mock.calls[0]?.[1]).toMatchObject({
      ...GD_SPRINGS.layout,
      reduceMotion: NEVER,
    });
    everyAnimationIsNever();
  });

  it('an arrival waits 150 ms and grows over 260 ms; reduced motion fades over 120 ms with no wait', () => {
    inboxArrive(false)(undefined as never);
    expect(jest.mocked(withDelay).mock.calls[0]?.[0]).toBe(150);
    expect(jest.mocked(withTiming).mock.calls[0]?.[1]).toMatchObject({ duration: 260 });
    everyAnimationIsNever();
    jest.clearAllMocks();
    inboxArrive(true)(undefined as never);
    expect(jest.mocked(withDelay)).not.toHaveBeenCalled();
    expect(jest.mocked(withTiming).mock.calls[0]?.[1]).toMatchObject({ duration: GD_MS.reduced });
    everyAnimationIsNever();
  });

  it('a leaver fades over 90 ms', () => {
    inboxLeave(undefined as never);
    expect(jest.mocked(withTiming).mock.calls[0]?.[1]).toMatchObject({ duration: 90 });
    everyAnimationIsNever();
  });

  it('the tray height waits 70 ms over 240 ms; reduced motion cuts', () => {
    inboxTrayHeight(120, false);
    expect(jest.mocked(withDelay).mock.calls[0]?.[0]).toBe(70);
    expect(jest.mocked(withTiming).mock.calls[0]?.[1]).toMatchObject({ duration: 240 });
    everyAnimationIsNever();
    jest.clearAllMocks();
    expect(inboxTrayHeight(120, true)).toBe(120);
    expect(jest.mocked(withTiming)).not.toHaveBeenCalled();
  });

  it('the tray fades out over 160 ms and back over 240 ms; reduced motion over 120 ms', () => {
    inboxTrayFade(0, false);
    inboxTrayFade(1, false);
    inboxTrayFade(0, true);
    expect(jest.mocked(withTiming).mock.calls.map(([, cfg]) => cfg?.duration)).toEqual([
      160, 240, 120,
    ]);
    everyAnimationIsNever();
  });

  it('the seat pops as a withSequence of 147 then 273 ms, one timing per segment (shared 10.10)', () => {
    inboxArmedPop();
    expect(jest.mocked(withSequence).mock.calls[0]?.[0]).toBe(NEVER);
    const segments = jest
      .mocked(withTiming)
      .mock.calls.map(([to, cfg]) => [to, Math.round(cfg?.duration ?? 0), cfg?.reduceMotion]);
    expect(segments).toEqual([
      [1.16, 147, NEVER],
      [1, 273, NEVER],
    ]);
  });
});
