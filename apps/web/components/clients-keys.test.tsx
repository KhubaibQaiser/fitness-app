// @vitest-environment jsdom
import { act, createElement, useRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type * as ReactNative from 'react-native';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { CLIENTS_COLUMN_ID } from '../../../packages/app/src/features/clients/clients-ids';
import type * as KeysModule from '../../../packages/app/src/features/clients/use-clients-keys';
import type { GdInputInstance } from '../../../packages/app/src/glass-deck/gd-field-types';

// The web build aliases react-native to react-native-web (next.config.mjs).
vi.mock('react-native', () => vi.importActual('react-native-web'));

/**
 * The roster's keys with focus in the search (design 8.2). react-native-web's TextInput stops a keydown from
 * bubbling, so a listener on the document's bubble phase never hears a key typed in the search: this test
 * presses the keys on a real TextInput.
 */
let keys: typeof KeysModule;
let rn: typeof ReactNative;
beforeAll(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  keys = await import('../../../packages/app/src/features/clients/use-clients-keys');
  rn = await import('react-native');
}, 30_000);

afterAll(() => vi.unstubAllGlobals());

let root: Root | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.replaceChildren();
});

const mount = (inColumnOnly = false, focusRows = false) => {
  const on = {
    onSearch: vi.fn(),
    onStep: vi.fn(() => 0),
    onOpen: vi.fn(),
    onEscape: vi.fn(),
    onSubmit: vi.fn(),
  };
  const Harness = () => {
    const search = useRef<GdInputInstance>(null);
    keys.useClientsKeys({ enabled: true, inColumnOnly, focusRows, search, ...on });
    return createElement(rn.TextInput, { ref: search, onSubmitEditing: on.onSubmit });
  };
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  act(() => root?.render(createElement(Harness)));
  const input = host.querySelector('input');
  if (input === null) throw new Error('no search input');
  act(() => input.focus());
  const press = (key: string, target: Element = input) => {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    act(() => void target.dispatchEvent(event));
    return event;
  };
  return { on, press };
};

describe('the roster keys with focus in the search (design 8.2)', () => {
  it('Down and Up move through the list from the search', () => {
    const { on, press } = mount();
    expect(press('ArrowDown').defaultPrevented).toBe(true);
    expect(on.onStep).toHaveBeenLastCalledWith(1, null);
    press('ArrowUp');
    expect(on.onStep).toHaveBeenLastCalledWith(-1, null);
    expect(on.onStep).toHaveBeenCalledTimes(2);
  });
  it('Down on a focused row steps from that row, wherever the selection is', () => {
    const { on, press } = mount();
    const row = document.body.appendChild(document.createElement('div'));
    row.id = 'clients-row-5';
    const button = row.appendChild(document.createElement('div'));
    button.setAttribute('role', 'button');
    press('ArrowDown', button);
    expect(on.onStep).toHaveBeenLastCalledWith(1, 5);
  });
  it('desktop: Down from the search takes focus to the row it moves to, and opens nothing (owner, 2026-12-10)', async () => {
    const { on, press } = mount(false, true);
    const row = document.body.appendChild(document.createElement('div'));
    row.id = 'clients-row-0';
    const button = row.appendChild(document.createElement('div'));
    button.setAttribute('role', 'button');
    button.tabIndex = 0;
    press('ArrowDown');
    await new Promise((done) => requestAnimationFrame(() => done(null)));
    expect(document.activeElement).toBe(button);
    expect(on.onOpen).not.toHaveBeenCalled();
  });
  it('phone: Down from the search leaves focus in the search', async () => {
    const { press } = mount();
    const row = document.body.appendChild(document.createElement('div'));
    row.id = 'clients-row-0';
    const button = row.appendChild(document.createElement('div'));
    button.setAttribute('role', 'button');
    button.tabIndex = 0;
    press('ArrowDown');
    await new Promise((done) => requestAnimationFrame(() => done(null)));
    expect(document.activeElement?.tagName).toBe('INPUT');
  });
  it('Escape in the search reaches the screen', () => {
    const { on, press } = mount();
    press('Escape');
    expect(on.onEscape).toHaveBeenCalledTimes(1);
  });
  it("Enter in the search is the field's own submit, once: the screen does not open a client a second time", () => {
    const { on, press } = mount();
    press('Enter');
    expect(on.onSubmit).toHaveBeenCalledTimes(1);
    expect(on.onOpen).not.toHaveBeenCalled();
  });
  it('"/" typed in the search is typed, not taken', () => {
    const { on, press } = mount();
    expect(press('/').defaultPrevented).toBe(false);
    expect(on.onSearch).not.toHaveBeenCalled();
  });
  it('leaves the keys of an open sheet alone', () => {
    const { on, press } = mount(false, true);
    const sheet = document.body.appendChild(document.createElement('div'));
    sheet.setAttribute('aria-modal', 'true');
    const button = sheet.appendChild(document.createElement('button'));
    expect(press('ArrowDown', button).defaultPrevented).toBe(false);
    expect(press('/', button).defaultPrevented).toBe(false);
    expect(on.onStep).not.toHaveBeenCalled();
    expect(on.onSearch).not.toHaveBeenCalled();
  });
  it('with nothing focused, Enter opens and "/" goes to the search', () => {
    const { on, press } = mount();
    press('Enter', document.body);
    expect(on.onOpen).toHaveBeenCalledTimes(1);
    press('/', document.body);
    expect(on.onSearch).toHaveBeenCalledTimes(1);
  });
});

describe('the roster keys beside an open client page (client page design 8.2)', () => {
  it('act only while focus is in the column: elsewhere the page takes the arrows, Enter and Escape', () => {
    const { on, press } = mount(true);
    const page = document.body.appendChild(document.createElement('div'));
    page.tabIndex = 0;
    expect(press('ArrowDown', page).defaultPrevented).toBe(false);
    expect(press('Enter', page).defaultPrevented).toBe(false);
    expect(on.onStep).not.toHaveBeenCalled();
    expect(on.onOpen).not.toHaveBeenCalled();
    const column = document.body.appendChild(document.createElement('div'));
    column.id = CLIENTS_COLUMN_ID;
    const row = column.appendChild(document.createElement('div'));
    row.id = 'clients-row-2';
    const button = row.appendChild(document.createElement('div'));
    button.setAttribute('role', 'button');
    expect(press('ArrowDown', button).defaultPrevented).toBe(true);
    expect(on.onStep).toHaveBeenLastCalledWith(1, 2);
  });
});
