import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { gdGoState } from '../../../ui/src/glass-deck/gd-form-logic';
import { GD_FORM } from '../../../ui/src/glass-deck/gd-form-spec';
import { GD_MS, GD_SPRINGS } from '../../../ui/src/glass-deck/gd-motion';
import { commit, fakeReact, render, resetRuntime } from './fake-react-test-runtime';

const mocks = vi.hoisted(() => ({
  leaving: { value: false },
  haptic: vi.fn(),
  withSpring: vi.fn((to: number) => ({ spring: to })),
  withTiming: vi.fn((to: number) => ({ timing: to })),
}));

vi.mock('react', async () => (await import('./fake-react-test-runtime')).fakeReact);
vi.mock('./gd-leaving-context', () => ({ useGdLeaving: () => mocks.leaving.value }));
vi.mock('@gymos/platform', () => ({ haptic: mocks.haptic }));
vi.mock('@gymos/ui', () => ({ GD_FORM, GD_MS, GD_SPRINGS }));
vi.mock('react-native-reanimated', () => ({
  cancelAnimation: () => undefined,
  Easing: { linear: 'linear', bezier: () => 'bezier' },
  useAnimatedProps: (fn: () => unknown) => fn,
  useAnimatedStyle: (fn: () => unknown) => fn,
  useSharedValue: (v: unknown) => fakeReact.useRef({ value: v }).current,
  withDelay: (_ms: number, v: unknown) => v,
  withRepeat: (v: unknown) => v,
  withSpring: mocks.withSpring,
  withTiming: mocks.withTiming,
}));

beforeEach(() => {
  resetRuntime();
  vi.useFakeTimers();
  mocks.haptic.mockReset();
  mocks.leaving.value = false;
  mocks.withSpring.mockClear();
  mocks.withTiming.mockClear();
});
afterEach(() => vi.useRealTimers());

const setup = async () => {
  const { useGdGoMotion } = await import('./use-gd-go-motion.native');
  return (phase: 'idle' | 'waiting' | 'success', reduced = false) => {
    // A new state object each call, as `gdGoState` gives: the effects must not depend on its identity.
    render(() => useGdGoMotion(gdGoState(phase, reduced), reduced));
    commit();
  };
};

describe('the waiting primary on native (doc 9.14, 10.7)', () => {
  it('fires the success haptic once, as the check starts to draw (140 ms in)', async () => {
    const frame = await setup();
    frame('waiting');
    frame('success');
    expect(mocks.haptic).not.toHaveBeenCalled();
    vi.advanceTimersByTime(139);
    expect(mocks.haptic).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(mocks.haptic).toHaveBeenCalledTimes(1);
    expect(mocks.haptic).toHaveBeenCalledWith('success');
    frame('success');
    vi.advanceTimersByTime(1000);
    expect(mocks.haptic).toHaveBeenCalledTimes(1);
  });
  it('no haptic while idle or waiting', async () => {
    const frame = await setup();
    frame('idle');
    frame('waiting');
    vi.advanceTimersByTime(1000);
    expect(mocks.haptic).not.toHaveBeenCalled();
  });
  it('under reduced motion the haptic comes at once', async () => {
    const frame = await setup();
    frame('waiting', true);
    frame('success', true);
    vi.advanceTimersByTime(0);
    expect(mocks.haptic).toHaveBeenCalledTimes(1);
  });
  it('a re-render with the same phase does not restart the label spring or the fades', async () => {
    const frame = await setup();
    frame('waiting');
    const springs = mocks.withSpring.mock.calls.length;
    const timings = mocks.withTiming.mock.calls.length;
    frame('waiting');
    frame('waiting');
    expect(mocks.withSpring.mock.calls.length).toBe(springs);
    expect(mocks.withTiming.mock.calls.length).toBe(timings);
  });
  it('inside the leaving copy of an exchange it does not buzz', async () => {
    const frame = await setup();
    mocks.leaving.value = true;
    frame('waiting');
    frame('success');
    vi.advanceTimersByTime(1000);
    expect(mocks.haptic).not.toHaveBeenCalled();
  });
});
