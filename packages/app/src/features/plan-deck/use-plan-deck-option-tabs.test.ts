import { beforeEach, describe, expect, it, vi } from 'vitest';
import { commit, render, resetRuntime, unmount } from '../../glass-deck/fake-react-test-runtime';

vi.mock('react', async () => (await import('../../glass-deck/fake-react-test-runtime')).fakeReact);

const watched: { targets: unknown[]; read: () => void; stopped: number } = {
  targets: [],
  read: () => undefined,
  stopped: 0,
};
class FakeResizeObserver {
  constructor(read: () => void) {
    watched.read = read;
  }
  observe(el: unknown) {
    watched.targets.push(el);
  }
  disconnect() {
    watched.stopped += 1;
  }
}
class FakeHTMLElement extends EventTarget {
  scrollLeft = 0;
  scrollWidth = 394;
  clientWidth = 334;
  children = ['control'];
  shown = vi.fn();
  querySelector(part: string) {
    return part === '[aria-pressed="true"]' ? { scrollIntoView: this.shown } : null;
  }
}
vi.stubGlobal('ResizeObserver', FakeResizeObserver);
vi.stubGlobal('HTMLElement', FakeHTMLElement);

const { usePlanDeckOptionTabs } = await import('./use-plan-deck-option-tabs');

const mount = (el: FakeHTMLElement, strict = false) => {
  const first = render(() => usePlanDeckOptionTabs('0.1'));
  first.box.current = el as never;
  commit({ strict });
};
const edges = () => render(() => usePlanDeckOptionTabs('0.1')).edges;

describe("a meal's scrolling option tabs (17.6, B19)", () => {
  beforeEach(() => {
    resetRuntime();
    Object.assign(watched, { targets: [], stopped: 0 });
  });

  it('does not scroll the page when it opens, strict mode included', () => {
    const el = new FakeHTMLElement();
    mount(el, true);
    expect(el.shown).not.toHaveBeenCalled();
  });
  it('brings a newly picked option into view, once', () => {
    const el = new FakeHTMLElement();
    mount(el);
    for (let again = 0; again < 2; again += 1) {
      render(() => usePlanDeckOptionTabs('0.6'));
      commit();
    }
    expect(el.shown).toHaveBeenCalledTimes(1);
    expect(el.shown).toHaveBeenCalledWith({ block: 'nearest', inline: 'nearest' });
  });
  it('updates its fades on a size change and on a scroll, and stops when it leaves', () => {
    const el = new FakeHTMLElement();
    mount(el);
    expect(watched.targets).toEqual([el, 'control']);
    watched.read();
    expect(edges()).toBe('tabs more-r');
    el.scrollLeft = 60;
    el.dispatchEvent(new Event('scroll'));
    expect(edges()).toBe('tabs more-l');
    unmount();
    expect(watched.stopped).toBe(1);
    el.scrollLeft = 0;
    el.dispatchEvent(new Event('scroll'));
    expect(edges()).toBe('tabs more-l');
  });
});
