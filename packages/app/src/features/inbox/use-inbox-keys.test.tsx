// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useInboxKeys } from './use-inbox-keys';

const Probe = ({
  enabled,
  ids,
  onRow,
}: {
  enabled: boolean;
  ids: readonly string[];
  onRow: (id: string) => void;
}) => {
  useInboxKeys({ enabled, ids, onRow });
  return (
    <section>
      <button id="inbox-row-first">
        <span>First notice</span>
      </button>
      <button id="inbox-row-second">Second notice</button>
      <input aria-label="Unrelated field" />
    </section>
  );
};

let host: HTMLDivElement;
let root: Root;
const onRow = vi.fn<(id: string) => void>();
const show = (enabled: boolean, ids: readonly string[] = ['first', 'second']) =>
  act(() => root.render(<Probe enabled={enabled} ids={ids} onRow={onRow} />));

const press = (target: EventTarget, key: string, extra: KeyboardEventInit = {}) => {
  const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...extra });
  act(() => {
    target.dispatchEvent(e);
  });
  return e;
};

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  onRow.mockClear();
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

describe('Inbox arrow navigation', () => {
  it('focuses and scrolls the next row from a child of the focused row', () => {
    show(true);
    const first = host.querySelector('#inbox-row-first span');
    const second = host.querySelector('#inbox-row-second');
    if (first === null || !(second instanceof HTMLElement)) throw new Error('Expected inbox rows');
    const scroll = vi.fn();
    Object.assign(second, { scrollIntoView: scroll });
    const focus = vi.spyOn(second, 'focus');

    expect(press(first, 'ArrowDown').defaultPrevented).toBe(true);
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(document.activeElement).toBe(second);
    expect(scroll).toHaveBeenCalledWith({ block: 'nearest' });
    expect(onRow).toHaveBeenCalledExactlyOnceWith('second');
  });

  it('uses the latest row set and leaves other keys, fields and closed views alone', () => {
    show(true, []);
    expect(press(document, 'ArrowUp').defaultPrevented).toBe(false);
    show(true, ['second']);
    const second = host.querySelector('#inbox-row-second');
    const field = host.querySelector('input');
    if (!(second instanceof HTMLElement) || field === null) throw new Error('Expected the inbox');
    Object.assign(second, { scrollIntoView: vi.fn() });

    expect(press(field, 'ArrowDown').defaultPrevented).toBe(false);
    expect(press(document, 'ArrowDown', { ctrlKey: true }).defaultPrevented).toBe(false);
    expect(press(document, 'ArrowDown').defaultPrevented).toBe(true);
    expect(onRow).toHaveBeenCalledExactlyOnceWith('second');

    show(false);
    expect(press(document, 'ArrowDown').defaultPrevented).toBe(false);
    show(true);
    act(() => root.render(null));
    expect(press(document, 'ArrowDown').defaultPrevented).toBe(false);
    expect(onRow).toHaveBeenCalledTimes(1);
  });
});
