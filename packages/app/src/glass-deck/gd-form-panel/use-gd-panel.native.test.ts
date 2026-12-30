import { beforeEach, describe, expect, it, vi } from 'vitest';
import { gdExchangeMoves } from '../../../../ui/src/glass-deck/gd-form-logic';
import { GD_FORM } from '../../../../ui/src/glass-deck/gd-form-spec';
import { GD_MS, GD_SPRINGS } from '../../../../ui/src/glass-deck/gd-motion';
import { commit, fakeReact, render, resetRuntime } from '../fake-react-test-runtime';
import type { useGdPanel } from './use-gd-panel.native';

const rt = vi.hoisted(() => ({ reduced: false }));

vi.mock('react', async () => (await import('../fake-react-test-runtime')).fakeReact);
vi.mock('react-native-reanimated', () => ({
  Easing: { linear: 'linear' },
  FadeIn: { duration: (ms: number) => ({ easing: () => ({ fade: ms }) }) },
  useSharedValue: (v: unknown) => fakeReact.useRef({ value: v }).current,
  useAnimatedStyle: (fn: () => unknown) => fn,
  withDelay: (ms: number, v: unknown) => ({ delay: ms, v }),
  withSpring: (to: number, cfg: unknown) => ({ spring: to, cfg }),
}));
vi.mock('@gymos/ui', () => ({
  GD_FORM,
  GD_MS,
  GD_SPRINGS,
  gdExchangeMoves,
  useReducedMotion: () => rt.reduced,
}));

let ready = true;
type Hook = ReturnType<typeof useGdPanel>;
let hook: Hook;
const frame = async (key: string, children: unknown) => {
  const { useGdPanel } = await import('./use-gd-panel.native');
  hook = render(() => useGdPanel(key, 1, ready, children as never));
  commit();
};
const layout = (height: number) =>
  hook.onContentLayout({ nativeEvent: { layout: { height } } } as never);

beforeEach(() => {
  resetRuntime();
  rt.reduced = false;
  ready = true;
});

describe('the native panel (doc 9.10, 10.8)', () => {
  it('has no leaving layer and no entering on the first content', async () => {
    await frame('signin', 'A');
    expect(hook.leaving).toBeNull();
    expect(hook.entering).toBeUndefined();
  });

  it('on a change of key shows the old content once more, and enters the new one only in that commit', async () => {
    await frame('signin', 'A');
    await frame('forgot', 'B');
    // The commit that mounted the new content was an exchange; `shown` caught up after it.
    expect(typeof hook.entering).toBe('function');
    await frame('forgot', 'B');
    expect(hook.leaving).toEqual({ key: 'signin', node: 'A' });
    expect(hook.entering).toBeUndefined();
    expect(hook.outTo).toBe(-16);
  });

  it('keeps no leaving layer before the screen is ready, or under reduced motion (a 120 ms fade in)', async () => {
    ready = false;
    await frame('signin', 'A');
    await frame('forgot', 'B');
    await frame('forgot', 'B');
    expect(hook.leaving).toBeNull();
    ready = true;
    rt.reduced = true;
    resetRuntime();
    await frame('signin', 'A');
    await frame('forgot', 'B');
    expect(hook.entering).toEqual({ fade: 120 });
    await frame('forgot', 'B');
    expect(hook.leaving).toBeNull();
  });

  it('clears the leaving layer only for the key that ended (a late timer of an older one does nothing)', async () => {
    await frame('a', 'A');
    await frame('b', 'B');
    await frame('b', 'B');
    await frame('c', 'C');
    await frame('c', 'C');
    expect(hook.leaving?.key).toBe('b');
    hook.onLeft('a');
    await frame('c', 'C');
    expect(hook.leaving?.key).toBe('b');
    hook.onLeft('b');
    await frame('c', 'C');
    expect(hook.leaving).toBeNull();
  });

  it('sets the height at once for the first layout, before ready and under reduced motion; otherwise on the layout spring', async () => {
    await frame('signin', 'A');
    layout(100);
    const style = () => (hook.heightStyle as unknown as () => { height?: unknown })();
    expect(style().height).toBe(124);
    layout(150);
    expect(style().height).toEqual({ spring: 174, cfg: GD_SPRINGS.layout });
    rt.reduced = true;
    await frame('signin', 'A');
    layout(80);
    expect(style().height).toBe(104);
  });
});
