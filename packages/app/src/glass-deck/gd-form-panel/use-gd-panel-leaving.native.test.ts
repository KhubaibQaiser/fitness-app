import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GD_FORM } from '../../../../ui/src/glass-deck/gd-form-spec';
import { commit, fakeReact, render, resetRuntime, unmount } from '../fake-react-test-runtime';

const mocks = vi.hoisted(() => ({
  // Like Reanimated's own jest mock: the animation jumps to its target.
  withTiming: vi.fn((to: number, _cfg: unknown) => to),
}));

vi.mock('react', async () => (await import('../fake-react-test-runtime')).fakeReact);
vi.mock('react-native-reanimated', () => ({
  Easing: { linear: 'linear' },
  useSharedValue: (v: unknown) => fakeReact.useRef({ value: v }).current,
  useAnimatedStyle: (fn: () => unknown) => fn,
  withTiming: mocks.withTiming,
}));
vi.mock('@gymos/ui', () => ({ GD_FORM }));

beforeEach(() => {
  resetRuntime();
  mocks.withTiming.mockClear();
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

describe('the leaving content on native (doc 9.10)', () => {
  it('fades and slides out over 100 ms, then reports its key', async () => {
    const { useGdPanelLeaving } = await import('./use-gd-panel-leaving.native');
    const onLeft = vi.fn();
    const style = render(() => useGdPanelLeaving('signin', -16, onLeft));
    commit();
    expect(onLeft).not.toHaveBeenCalled();
    vi.advanceTimersByTime(99);
    expect(onLeft).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onLeft).toHaveBeenCalledWith('signin');
    // One progress 0 to 1 over 100 ms, linear; at its end the content is gone (opacity 0) and 16 px away.
    expect(mocks.withTiming).toHaveBeenCalledWith(1, { duration: 100, easing: 'linear' });
    expect((style as unknown as () => unknown)()).toEqual({
      opacity: 0,
      transform: [{ translateX: -16 }],
    });
  });
  it('does not report a key after it unmounted', async () => {
    const { useGdPanelLeaving } = await import('./use-gd-panel-leaving.native');
    const onLeft = vi.fn();
    render(() => useGdPanelLeaving('signin', -16, onLeft));
    commit();
    unmount();
    vi.advanceTimersByTime(500);
    expect(onLeft).not.toHaveBeenCalled();
  });
});
