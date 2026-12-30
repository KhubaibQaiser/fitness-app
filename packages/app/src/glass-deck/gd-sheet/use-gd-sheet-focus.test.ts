// @vitest-environment jsdom
import { act, createElement, type Ref } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { View } from 'tamagui';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useGdSheetFocus } from './use-gd-sheet-focus';

vi.mock('tamagui', () => ({
  View: ({ ref }: { ref: Ref<HTMLDivElement> }) =>
    createElement('div', { ref, role: 'dialog', tabIndex: -1 }),
}));
vi.mock('@gymos/ui', async () => ({
  ...(await import('../../../../ui/src/glass-deck/gd-sheet-spec')),
  ...(await import('../../../../ui/src/components/focus-trap')),
}));

let host: HTMLDivElement;
let outside: HTMLDivElement;
let root: Root;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.useFakeTimers();
  host = document.body.appendChild(document.createElement('div'));
  outside = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  outside.remove();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const button = () => document.createElement('button');
const rectList = (...rects: DOMRect[]): DOMRectList =>
  Object.assign(rects, { item: (index: number) => rects[index] ?? null });
const visible = rectList(new DOMRect(0, 0, 1, 1));

const key = (
  name: string,
  {
    target = document,
    handled = false,
    ...init
  }: KeyboardEventInit & {
    target?: EventTarget;
    handled?: boolean;
  } = {},
) => {
  const e = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init });
  if (handled) e.preventDefault();
  act(() => {
    target.dispatchEvent(e);
  });
  return e;
};

const setup = () => {
  const field = button();
  const first = button();
  const last = button();
  const opener = outside.appendChild(button());
  const home = outside.appendChild(button());
  opener.focus();
  const onClose = vi.fn();
  const spies = {
    field: vi.spyOn(field, 'focus'),
    first: vi.spyOn(first, 'focus'),
    last: vi.spyOn(last, 'focus'),
    opener: vi.spyOn(opener, 'focus'),
    home: vi.spyOn(home, 'focus'),
  };

  const Probe = ({ open }: { open: boolean }) => {
    const { ref } = useGdSheetFocus({
      open,
      onClose,
      initialFocus: { current: field },
      returnFocus: { current: home },
    });
    return createElement(View, { ref });
  };
  const at = (open: boolean) => act(() => root.render(createElement(Probe, { open })));
  at(false);
  const dialog = host.querySelector('[role=dialog]');
  if (!(dialog instanceof HTMLElement)) throw new Error('Expected a panel dialog');
  dialog.append(first, field, last);
  const firstRects = vi.spyOn(first, 'getClientRects').mockReturnValue(visible);
  for (const stop of [field, last]) vi.spyOn(stop, 'getClientRects').mockReturnValue(visible);
  return { at, onClose, field, first, firstRects, last, opener, dialog, spies };
};

describe('the sheet keeps focus (9.6, 12)', () => {
  it('focuses the first field at 60 ms, with no page scroll', () => {
    const { at, field, spies } = setup();
    at(true);
    vi.advanceTimersByTime(59);
    expect(spies.field).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(spies.field).toHaveBeenCalledExactlyOnceWith({ preventScroll: true });
    expect(document.activeElement).toBe(field);
  });

  it('does not handle Escape during composition or after a field claims it', () => {
    const { at, field, onClose } = setup();
    at(true);
    key('Escape', { target: field, isComposing: true });
    key('Escape', { target: field, handled: true });
    expect(onClose).not.toHaveBeenCalled();
    expect(key('Escape', { target: field }).defaultPrevented).toBe(true);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('skips a hidden stop when wrapping Tab', () => {
    const { at, firstRects, last, field, spies } = setup();
    firstRects.mockReturnValue(rectList());
    at(true);
    last.focus();
    expect(key('Tab', { target: last }).defaultPrevented).toBe(true);
    expect(spies.field).toHaveBeenCalledWith({ preventScroll: true });
    expect(document.activeElement).toBe(field);
    expect(spies.first).not.toHaveBeenCalled();
  });

  it('uses the named return target when the opener has gone', () => {
    const { at, opener, spies } = setup();
    at(true);
    opener.remove();
    at(false);
    expect(spies.opener).not.toHaveBeenCalled();
    expect(spies.home).toHaveBeenCalledWith({ preventScroll: true });
  });

  it('ignores Escape and Tab from a different dialog', () => {
    const { at, onClose } = setup();
    at(true);
    const calendar = outside.appendChild(document.createElement('div'));
    calendar.setAttribute('role', 'dialog');
    const control = calendar.appendChild(button());
    expect(key('Escape', { target: control }).defaultPrevented).toBe(false);
    expect(key('Tab', { target: control }).defaultPrevented).toBe(false);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('wraps forward and backward at the ends and leaves ordinary Tab alone', () => {
    const { at, first, last, field } = setup();
    at(true);
    last.focus();
    expect(key('Tab', { target: last }).defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(first);
    expect(key('Tab', { target: first, shiftKey: true }).defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(last);
    field.focus();
    expect(key('Tab', { target: field }).defaultPrevented).toBe(false);
  });

  it('ignores keys while a dialog above holds it inert', () => {
    const { at, onClose, dialog, spies } = setup();
    at(true);
    dialog.setAttribute('inert', '');
    expect(key('Escape').defaultPrevented).toBe(false);
    expect(key('Tab').defaultPrevented).toBe(false);
    expect(onClose).not.toHaveBeenCalled();
    expect(spies.first).not.toHaveBeenCalled();
    dialog.removeAttribute('inert');
    expect(key('Escape').defaultPrevented).toBe(true);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('brings Tab back when focus is outside the dialogue', () => {
    const { at, first, opener } = setup();
    at(true);
    expect(key('Tab', { target: opener }).defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(first);
  });

  it('restores focus without scrolling and stops reading keys when closed', () => {
    const { at, opener, onClose, spies } = setup();
    at(true);
    vi.advanceTimersByTime(60);
    at(false);
    expect(spies.opener).toHaveBeenCalledExactlyOnceWith({ preventScroll: true });
    expect(document.activeElement).toBe(opener);
    expect(key('Escape').defaultPrevented).toBe(false);
    expect(onClose).not.toHaveBeenCalled();
  });
});
