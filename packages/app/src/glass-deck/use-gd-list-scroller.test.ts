import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, resetRuntime } from './fake-react-test-runtime';
import type { useGdListScroller } from './use-gd-list-scroller';

vi.mock('react', async () => (await import('./fake-react-test-runtime')).fakeReact);
vi.mock('@gymos/ui', () => ({
  gdRowHeight: () => 68,
  gdListWindow: (count: number, _layout: string, scroll: number, viewport: number) => ({
    start: Math.min(count, Math.max(0, Math.floor(scroll / 68) - 6)),
    end: Math.min(count, Math.ceil((scroll + viewport) / 68) + 6),
  }),
}));

beforeEach(resetRuntime);

const scrollEvent = (y: number) => ({ nativeEvent: { contentOffset: { y } } }) as never;
const hook = () => useScroller(300, 'desktop', 600);
let useScroller: typeof useGdListScroller;

describe('useGdListScroller', () => {
  beforeEach(async () => {
    ({ useGdListScroller: useScroller } = await import('./use-gd-list-scroller'));
  });

  it('wires scroll and layout to the window, then to the screen own listeners', () => {
    const own = { onScroll: vi.fn(), onLayout: vi.fn() };
    const props = render(hook).bind(own);
    props.onScroll(scrollEvent(6800));
    expect(own.onScroll).toHaveBeenCalledTimes(1);
    expect(render(hook).start).toBeGreaterThan(80);
    props.onLayout({ nativeEvent: { layout: { height: 300 } } } as never);
    expect(own.onLayout).toHaveBeenCalledTimes(1);
  });

  it('throttles scroll events at 16 and hides the bar', () => {
    expect(render(hook).bind()).toMatchObject({
      scrollEventThrottle: 16,
      showsVerticalScrollIndicator: false,
    });
  });

  it('hands out one ref and scrollTo moves the window and the scroll view together', () => {
    const first = render(hook);
    const scrollTo = vi.fn();
    first.ref.current = { scrollTo } as never;
    first.scrollTo(900);
    expect(scrollTo).toHaveBeenCalledWith({ y: 900, animated: false });
    expect(render(hook).ref).toBe(first.ref);
    expect(render(hook).start).toBeGreaterThan(0);
  });
});

describe('GdListScroller', () => {
  const src = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8');

  it('puts overscroll-behavior: contain on the scroll box', () => {
    expect(src('./gd-list-scroller.tsx')).toMatch(/overscrollBehavior: 'contain'/);
  });

  it('is the scroll box of both the Clients and the Today list', () => {
    expect(src('../features/clients/clients-column.tsx')).toContain('<GdListScroller');
    expect(src('../features/today-deck/today-rail.tsx')).toContain('<GdListScroller');
    expect(src('../features/today-deck/today-rail.tsx')).not.toContain('<ScrollView');
  });
});
