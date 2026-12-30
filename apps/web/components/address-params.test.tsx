// @vitest-environment jsdom
import { act, Activity, useSyncExternalStore } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  addressPick,
  addressText,
  type AddressMove,
  type AddressSpec,
} from '../../../packages/app/src/lib/address-params';
import { useRouteTestModel } from './use-route-test-model';

const { moved, shown } = vi.hoisted(() => ({
  moved: new Set<() => void>(),
  shown: { search: '', pathname: '' },
}));
vi.mock('solito/navigation', () => {
  const on = (listener: () => void) => {
    moved.add(listener);
    return () => moved.delete(listener);
  };
  return {
    usePathname: () => useSyncExternalStore(on, () => shown.pathname),
    useSearchParams: () => new URLSearchParams(useSyncExternalStore(on, () => shown.search)),
  };
});

const { useAddressParams } = await import('../../../packages/app/src/lib/use-address-params');

type Filters = { show: 'all' | 'new'; q: string };
const spec: AddressSpec<Filters> = { show: addressPick('all', ['new']), q: addressText(60) };
const keepMark = () => ({ mark: 'c1' });
const keepsBesideClient = ({ to }: AddressMove) => to !== '/clients';

let model: ReturnType<typeof useAddressParams<Filters>>;
const capture = (next: typeof model) => {
  model = next;
};
const Screen = () => {
  const next = useAddressParams(spec, keepMark, keepsBesideClient);
  useRouteTestModel(next, capture);
  return <p>{`${next.value.show}|${next.value.q}`}</p>;
};

const go = (href: string, state: unknown = null) => {
  window.history.pushState(state, '', href);
  shown.pathname = window.location.pathname;
  shown.search = window.location.search;
  moved.forEach((tell) => tell());
};
const address = () => `${window.location.pathname}${window.location.search}`;

let root: Root;
let box: HTMLElement;
const open = () => {
  box = document.body.appendChild(document.createElement('div'));
  root = createRoot(box);
  act(() => root.render(<Screen />));
};

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  go('/clients');
});
afterEach(() => {
  act(() => root.unmount());
  box.remove();
  vi.unstubAllGlobals();
});

it('starts from the address, so a refresh keeps the choices', () => {
  go('/clients?show=new&q=adn');
  open();
  expect(box.textContent).toBe('new|adn');
});

it('puts a choice in the address with no new history step, and keeps the entry mark', () => {
  open();
  const steps = window.history.length;
  act(() => {
    model.set({ show: 'new' });
    model.set({ q: 'adn' });
  });
  expect(box.textContent).toBe('new|adn');
  expect(address()).toBe('/clients?show=new&q=adn');
  expect(window.history.length).toBe(steps);
  expect(window.history.state).toEqual({ mark: 'c1' });
  act(() => model.set({ show: 'all', q: '' }));
  expect(address()).toBe('/clients');
});

it('hands the router an entry state without its own marker, so the router learns the new address', () => {
  go('/clients', { __NA: true });
  open();
  act(() => model.set({ show: 'new' }));
  expect(window.history.state).not.toHaveProperty('__NA');
});

it('carries the choices to an address that opens without them, beside parameters that are not its own', () => {
  go('/clients?show=new');
  open();
  act(() => go('/clients/c1?from=today'));
  expect(box.textContent).toBe('new|');
  expect(address()).toBe('/clients/c1?from=today&show=new');
});

it.each([
  ['the menu', '/clients', 'all|'],
  ['a link with its own choices', '/clients?q=bilal', 'all|bilal'],
])('follows an address the coach moved to: %s', (_way, href, text) => {
  go('/clients?show=new&q=adn');
  open();
  act(() => go(href));
  expect(box.textContent).toBe(text);
  expect(address()).toBe(href);
});

it('gives a link that carries the choices', () => {
  go('/clients?show=new&q=a%20b');
  open();
  expect(model.href('/clients/c1')).toBe('/clients/c1?show=new&q=a+b');
  expect(model.href('/clients/c1', { q: 'abc' })).toBe('/clients/c1?show=new&q=abc');
});

it.each([
  ['the menu, with no choices in the address', '/clients', 'all|', '/clients'],
  ['the browser Back button', '/clients?show=new&q=adn', 'new|adn', '/clients?show=new&q=adn'],
])('a page the router kept hidden follows the address again: %s', (_way, href, text, after) => {
  go('/clients?show=new&q=adn');
  box = document.body.appendChild(document.createElement('div'));
  root = createRoot(box);
  const page = (mode: 'visible' | 'hidden') => (
    <Activity mode={mode}>
      <Screen />
    </Activity>
  );
  act(() => root.render(page('visible')));
  act(() => {
    root.render(page('hidden'));
    go('/notifications');
  });
  expect(address()).toBe('/notifications');
  const written = vi.spyOn(window.history, 'replaceState');
  act(() => {
    root.render(page('visible'));
    go(href);
  });
  expect(box.textContent).toBe(text);
  expect(address()).toBe(after);
  expect(written).not.toHaveBeenCalled();
  written.mockRestore();
});
