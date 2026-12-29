// @vitest-environment jsdom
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
const scroller = () => {
  const el = Object.assign(document.createElement('div'), {
    measure: vi.fn(),
    measureInWindow: vi.fn(),
    measureLayout: vi.fn(),
  });
  Object.defineProperties(el, {
    scrollWidth: { value: 394 },
    clientWidth: { value: 334 },
  });
  const control = document.createElement('button');
  control.setAttribute('aria-pressed', 'true');
  const shown = vi.fn();
  Object.defineProperty(control, 'scrollIntoView', { value: shown });
  el.append(control);
  return { el, control, shown };
};
vi.stubGlobal('ResizeObserver', FakeResizeObserver);

const { usePlanDeckOptionTabs } = await import('./use-plan-deck-option-tabs');

const mount = (el: ReturnType<typeof scroller>['el'], strict = false) => {
  const first = render(() => usePlanDeckOptionTabs('0.1'));
  first.box.current = el;
  commit({ strict });
};
const edges = () => render(() => usePlanDeckOptionTabs('0.1')).edges;

describe("a meal's scrolling option tabs (17.6, B19)", () => {
  beforeEach(() => {
    resetRuntime();
    Object.assign(watched, { targets: [], stopped: 0 });
  });

  it('does not scroll the page when it opens, strict mode included', () => {
    const { el, shown } = scroller();
    mount(el, true);
    expect(shown).not.toHaveBeenCalled();
  });
  it('brings a newly picked option into view, once', () => {
    const { el, shown } = scroller();
    mount(el);
    for (let again = 0; again < 2; again += 1) {
      render(() => usePlanDeckOptionTabs('0.6'));
      commit();
    }
    expect(shown).toHaveBeenCalledTimes(1);
    expect(shown).toHaveBeenCalledWith({ block: 'nearest', inline: 'nearest' });
  });
  it('updates its fades on a size change and on a scroll, and stops when it leaves', () => {
    const { el, control } = scroller();
    mount(el);
    expect(watched.targets).toEqual([el, control]);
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
