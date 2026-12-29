import { beforeEach, describe, expect, it, vi } from 'vitest';
import { commit, render, resetRuntime, unmount } from '../../glass-deck/fake-react-test-runtime';
import type { SaveBar } from './plan-deck-save-words';

vi.mock('react', async () => (await import('../../glass-deck/fake-react-test-runtime')).fakeReact);
vi.mock('@gymos/ui', () => ({ useReducedMotion: () => false }));
vi.mock('./plan-deck-save-css', () => ({ PLAN_LEAVE_MS: 180 }));
const shown = vi.hoisted(() => ({ mounted: true }));
vi.mock('../../glass-deck/use-gd-sheet-presence', () => ({ useGdSheetPresence: () => shown }));

const sizes: { read: () => void; stopped: number } = { read: () => undefined, stopped: 0 };
vi.stubGlobal(
  'ResizeObserver',
  class {
    constructor(read: () => void) {
      sizes.read = read;
    }
    observe = () => undefined;
    disconnect = () => {
      sizes.stopped += 1;
    };
  },
);
class FakeHTMLElement {
  offsetHeight = 114;
  contains = () => false;
}
vi.stubGlobal('HTMLElement', FakeHTMLElement);
vi.stubGlobal('document', { activeElement: null, body: null });

const { usePlanDeckSaveBar } = await import('./use-plan-deck-save-bar');

const page = new Map<string, string>();
const el = new FakeHTMLElement();
const draw = () => {
  const s = render(() =>
    usePlanDeckSaveBar({ kind: 'waiting', line: 'x', small: null } as unknown as SaveBar, {
      current: null,
    }),
  );
  s.box.current = el as never;
  commit();
};

describe('the save bar tells the page its height (18.7)', () => {
  beforeEach(() => {
    resetRuntime();
    page.clear();
    sizes.stopped = 0;
    shown.mounted = true;
    el.offsetHeight = 114;
    Reflect.set(el, 'parentElement', {
      style: {
        setProperty: (name: string, value: string) => page.set(name, value),
        removeProperty: (name: string) => page.delete(name),
      },
    });
  });
  it('follows the bar as its words get longer', () => {
    draw();
    sizes.read();
    expect(page.get('--bar-h')).toBe('114px');
    el.offsetHeight = 248;
    sizes.read();
    expect(page.get('--bar-h')).toBe('248px');
  });
  it('takes it back when the bar has left', () => {
    draw();
    sizes.read();
    unmount();
    expect(page.has('--bar-h')).toBe(false);
    expect(sizes.stopped).toBe(1);
  });
});
