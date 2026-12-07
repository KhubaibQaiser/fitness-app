import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GD_FORM } from '../../../ui/src/glass-deck/gd-form-spec';
import { commit, fakeReact, render, resetRuntime, unmount } from './fake-react';

vi.mock('react', async () => (await import('./fake-react')).fakeReact);
vi.mock('react-native-reanimated', () => ({
  Easing: { linear: 'linear' },
  useSharedValue: (v: unknown) => fakeReact.useRef({ value: v }).current,
  useAnimatedStyle: (fn: () => unknown) => fn,
  withTiming: (to: number, cfg: unknown) => ({ to, cfg }),
}));
vi.mock('@gymos/ui', () => ({ GD_FORM }));

beforeEach(() => {
  resetRuntime();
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
    expect(style).toBeTypeOf('function');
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
