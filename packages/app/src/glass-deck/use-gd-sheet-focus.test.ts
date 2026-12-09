import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { commit, render, resetRuntime, unmount } from './fake-react-test-runtime';

vi.mock('react', async () => (await import('./fake-react-test-runtime')).fakeReact);
vi.mock('@gymos/ui', async () => await import('../../../ui/src/glass-deck/gd-sheet-spec'));

type Key = { key: string; shiftKey?: boolean; preventDefault: () => void };
class FakeEl {
  readonly fake = true;
  isConnected = true;
  focus = vi.fn(() => {
    doc.activeElement = this;
  });
  contains = (other: unknown) => other === this || this.kids.includes(other as FakeEl);
  constructor(public kids: FakeEl[] = []) {}
  querySelectorAll = () => this.kids;
}
const doc = { activeElement: null as FakeEl | null, handlers: new Map<string, (e: Key) => void>() };

beforeEach(() => {
  resetRuntime();
  vi.useFakeTimers();
  doc.activeElement = null;
  doc.handlers.clear();
  vi.stubGlobal('HTMLElement', FakeEl);
  vi.stubGlobal('document', {
    get activeElement() {
      return doc.activeElement;
    },
    addEventListener: (n: string, f: (e: Key) => void) => doc.handlers.set(n, f),
    removeEventListener: (n: string) => doc.handlers.delete(n),
  });
});
afterEach(() => {
  unmount();
  vi.useRealTimers();
});

const key = (k: string, shiftKey = false) => {
  const e = { key: k, shiftKey, preventDefault: vi.fn() };
  doc.handlers.get('keydown')?.(e);
  return e;
};

const setup = async () => {
  const { useGdSheetFocus } = await import('./use-gd-sheet-focus');
  const onClose = vi.fn();
  const field = new FakeEl();
  const first = new FakeEl();
  const last = new FakeEl();
  const dialog = new FakeEl([first, field, last]);
  const opener = new FakeEl();
  doc.activeElement = opener;
  const at = (open: boolean) => {
    const s = render(() => useGdSheetFocus({ open, onClose, initialFocus: { current: field } }));
    s.ref.current = dialog as never;
    commit();
    return s;
  };
  return { at, onClose, field, first, last, opener, dialog };
};

describe('the sheet keeps focus (9.6, 12)', () => {
  it('focus moves to the field 60 ms after opening, not before', async () => {
    const { at, field } = await setup();
    at(true);
    vi.advanceTimersByTime(59);
    expect(field.focus).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(field.focus).toHaveBeenCalledTimes(1);
  });
  it('Escape closes it', async () => {
    const { at, onClose } = await setup();
    at(true);
    const e = key('Escape');
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(e.preventDefault).toHaveBeenCalled();
  });
  it('Tab from the last stop wraps to the first, Shift-Tab from the first to the last, in between the browser steps', async () => {
    const { at, first, last, field } = await setup();
    at(true);
    doc.activeElement = last;
    expect(key('Tab').preventDefault).toHaveBeenCalled();
    expect(first.focus).toHaveBeenCalled();
    doc.activeElement = first;
    key('Tab', true);
    expect(last.focus).toHaveBeenCalled();
    doc.activeElement = field;
    expect(key('Tab').preventDefault).not.toHaveBeenCalled();
  });
  it('Tab with focus outside the dialog comes back in', async () => {
    const { at, first } = await setup();
    at(true);
    doc.activeElement = new FakeEl();
    key('Tab');
    expect(first.focus).toHaveBeenCalled();
  });
  it('closing returns focus to what opened it, and no key is read while closed', async () => {
    const { at, opener, onClose } = await setup();
    at(true);
    vi.advanceTimersByTime(60);
    at(false);
    expect(opener.focus).toHaveBeenCalledTimes(1);
    expect(doc.handlers.has('keydown')).toBe(false);
    key('Escape');
    expect(onClose).not.toHaveBeenCalled();
  });
  it('a closing opener that is gone from the page is not focused', async () => {
    const { at, opener } = await setup();
    at(true);
    opener.isConnected = false;
    at(false);
    expect(opener.focus).not.toHaveBeenCalled();
  });
});
