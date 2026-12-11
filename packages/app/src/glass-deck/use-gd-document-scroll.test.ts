import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { commit, render, resetRuntime, unmount } from './fake-react-test-runtime';

vi.mock('react', async () => (await import('./fake-react-test-runtime')).fakeReact);

class FakeElement {
  scrollTo = vi.fn();
}

const listeners = new Map<string, () => void>();
const win = {
  scrollX: 0,
  scrollY: 0,
  innerWidth: 390,
  innerHeight: 844,
  document: { scrollingElement: { scrollWidth: 390, scrollHeight: 2400 } },
  matchMedia: () => ({ addEventListener: vi.fn(), removeEventListener: vi.fn() }),
  scrollTo: vi.fn(),
  addEventListener: (type: string, fn: () => void) => listeners.set(type, fn),
  removeEventListener: (type: string) => listeners.delete(type),
};

const setup = (overflowY: 'visible' | 'auto') => {
  vi.stubGlobal('HTMLElement', FakeElement);
  vi.stubGlobal('window', win);
  vi.stubGlobal('getComputedStyle', () => ({ overflowY }));
};

beforeEach(() => {
  resetRuntime();
  listeners.clear();
  win.scrollTo.mockClear();
});
afterEach(() => vi.unstubAllGlobals());

const mount = async (overflowY: 'visible' | 'auto') => {
  setup(overflowY);
  const { useGdDocumentScroll } = await import('./use-gd-document-scroll');
  const onScroll = vi.fn();
  const onLayout = vi.fn();
  const ref = { current: null as unknown };
  const hook = () => useGdDocumentScroll({ ref: ref as never, onScroll, onLayout });
  const node = new FakeElement();
  const own = node.scrollTo;
  render(hook).ref(node as never);
  // Each pass: the node lands in state, the CSS is read, the window is bound.
  for (let i = 0; i < 3; i++) {
    render(hook);
    commit();
  }
  return { result: render(hook), node, own, ref, onScroll, onLayout };
};

describe('useGdDocumentScroll (ADR-0025)', () => {
  it('while the document scrolls, the screen hears the window and its ref scrolls the window', async () => {
    const { result, node, own, ref, onScroll, onLayout } = await mount('visible');
    expect(ref.current).toBe(node);
    expect(result.onScroll).toBeUndefined();
    expect(onLayout).toHaveBeenCalledWith(
      expect.objectContaining({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 844 } } }),
    );
    win.scrollY = 640;
    listeners.get('scroll')?.();
    const [event] = onScroll.mock.lastCall as [{ nativeEvent: { contentOffset: object } }];
    expect(event.nativeEvent.contentOffset).toEqual({ x: 0, y: 640 });
    node.scrollTo({ y: 120, animated: false });
    expect(win.scrollTo).toHaveBeenCalledWith({ top: 120, behavior: 'instant' });
    unmount();
    expect(node.scrollTo).toBe(own);
    expect(listeners.size).toBe(0);
  });

  it('while the scroller is its own, everything passes through and the window is not bound', async () => {
    const { result, node, own, onScroll } = await mount('auto');
    expect(result.onScroll).toBe(onScroll);
    expect(node.scrollTo).toBe(own);
    expect(listeners.size).toBe(0);
  });
});
