import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { commit, render, resetRuntime, unmount } from './fake-react-test-runtime';

vi.mock('react', async () => (await import('./fake-react-test-runtime')).fakeReact);
vi.mock('@gymos/ui', async () => ({
  ...(await import('../../../ui/src/glass-deck/gd-sheet-spec')),
  ...(await import('../../../ui/src/components/focus-trap')),
}));

type Key = {
  key: string;
  shiftKey?: boolean;
  isComposing?: boolean;
  defaultPrevented?: boolean;
  target?: FakeEl;
  preventDefault: () => void;
};
class FakeEl {
  readonly fake = true;
  isConnected = true;
  shown = true;
  under: FakeEl | null = null;
  closest = () => this.under;
  getClientRects = () => (this.shown ? [1] : []);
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

const key = (k: string, shiftKey = false, extra: Partial<Key> = {}) => {
  const e = { key: k, shiftKey, preventDefault: vi.fn(), ...extra };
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
  const home = new FakeEl();
  doc.activeElement = opener;
  const at = (open: boolean) => {
    const s = render(() =>
      useGdSheetFocus({
        open,
        onClose,
        initialFocus: { current: field },
        returnFocus: { current: home },
      }),
    );
    s.ref.current = dialog as never;
    commit();
    return s;
  };
  return { at, onClose, field, first, last, opener, dialog, home };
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
  it('every focus call keeps the page where it is (the panel is partly off screen at 60 ms)', async () => {
    const { at, field, last, opener } = await setup();
    at(true);
    vi.advanceTimersByTime(60);
    expect(field.focus).toHaveBeenCalledWith({ preventScroll: true });
    doc.activeElement = new FakeEl();
    key('Tab');
    at(false);
    expect(opener.focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(last.focus).not.toHaveBeenCalled();
  });
  it('Escape is not ours while text is being composed or a field inside has already handled it', async () => {
    const { at, onClose } = await setup();
    at(true);
    key('Escape', false, { isComposing: true });
    key('Escape', false, { defaultPrevented: true });
    expect(onClose).not.toHaveBeenCalled();
    key('Escape');
    expect(onClose).toHaveBeenCalledTimes(1);
  });
  it('a hidden first stop does not break the wrap', async () => {
    const { at, first, last, field } = await setup();
    at(true);
    first.shown = false;
    doc.activeElement = last;
    key('Tab');
    expect(field.focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(first.focus).not.toHaveBeenCalled();
  });
  it('when the opener is gone, focus goes to the control the screen named', async () => {
    const { at, opener, home } = await setup();
    at(true);
    opener.isConnected = false;
    at(false);
    expect(opener.focus).not.toHaveBeenCalled();
    expect(home.focus).toHaveBeenCalledWith({ preventScroll: true });
  });
  it('Escape closes it', async () => {
    const { at, onClose } = await setup();
    at(true);
    const e = key('Escape');
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(e.preventDefault).toHaveBeenCalled();
  });
  it('leaves the keys of a dialog above it alone: the calendar, or the question before leaving', async () => {
    const { at, onClose, last } = await setup();
    at(true);
    const inCalendar = new FakeEl();
    inCalendar.under = new FakeEl();
    doc.activeElement = last;
    expect(key('Escape', false, { target: inCalendar }).preventDefault).not.toHaveBeenCalled();
    expect(key('Tab', false, { target: inCalendar }).preventDefault).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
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
  it('its keys belong to a dialog opened over it, until that one closes', async () => {
    const { at, onClose, dialog, first } = await setup();
    at(true);
    dialog.under = new FakeEl();
    doc.activeElement = new FakeEl();
    expect(key('Escape').preventDefault).not.toHaveBeenCalled();
    key('Tab');
    expect(onClose).not.toHaveBeenCalled();
    expect(first.focus).not.toHaveBeenCalled();
    dialog.under = null;
    key('Escape');
    expect(onClose).toHaveBeenCalledTimes(1);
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
});
