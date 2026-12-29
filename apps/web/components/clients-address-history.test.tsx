// @vitest-environment jsdom
import { act, useSyncExternalStore } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  CLIENTS_ADDRESS,
  clientsKeepsChoices,
  type ClientsAddress,
} from '../../../packages/app/src/features/clients/clients-address';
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
const { tellLeaving } = await import('../../../packages/app/src/lib/leaving');

let list: ReturnType<typeof useAddressParams<ClientsAddress>>;
const capture = (next: typeof list) => {
  list = next;
};
const List = () => {
  const next = useAddressParams(CLIENTS_ADDRESS, undefined, clientsKeepsChoices);
  useRouteTestModel(next, capture);
  return null;
};

const land = () => {
  shown.pathname = window.location.pathname;
  shown.search = window.location.search;
  moved.forEach((tell) => tell());
};
const push = (href: string) =>
  act(() => {
    tellLeaving(href);
    window.history.pushState(null, '', href);
    land();
  });
const step = async (by: 1 | -1) => {
  await act(async () => {
    const arrived = new Promise((done) =>
      window.addEventListener('popstate', done, { once: true }),
    );
    window.history.go(by);
    await arrived;
    land();
  });
  act(land);
};
const choose = (show: ClientsAddress['show']) => {
  act(() => list.set({ show }));
  act(land);
};
const now = () => [list.value.show, `${window.location.pathname}${window.location.search}`];

let root: Root;
const open = (href: string) => {
  push(href);
  root = createRoot(document.createElement('div'));
  act(() => root.render(<List />));
};
beforeEach(() => vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true));
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

it('keeps a filter chosen beside a client on Back, however the client was opened', async () => {
  open('/clients');
  push('/clients/c1');
  choose('attention');
  await step(-1);
  expect(now()).toEqual(['attention', '/clients?show=attention']);
});

it('keeps a filter chosen beside a client reached by Forward', async () => {
  open('/clients');
  push('/clients/c1');
  await step(-1);
  await step(1);
  choose('attention');
  await step(-1);
  expect(now()).toEqual(['attention', '/clients?show=attention']);
});

it('keeps "All" chosen beside a client opened from a filtered list', async () => {
  open('/clients?show=attention');
  push('/clients/c1?show=attention');
  choose('all');
  await step(-1);
  expect(now()).toEqual(['all', '/clients']);
});

it('keeps a filter on Back after a move to the open client changed nothing', async () => {
  open('/clients');
  push('/clients/c1');
  choose('attention');
  act(() => tellLeaving('/clients/c1'));
  await step(-1);
  expect(now()).toEqual(['attention', '/clients?show=attention']);
});

it('starts fresh from the menu with a client open, and Back brings the filter back', async () => {
  open('/clients?show=attention');
  push('/clients/c1?show=attention');
  push('/clients');
  expect(now()).toEqual(['all', '/clients']);
  await step(-1);
  expect(now()).toEqual(['attention', '/clients/c1?show=attention']);
});

it('starts fresh from the menu on the list, and Back brings the filter back', async () => {
  open('/clients?show=attention');
  push('/clients');
  expect(now()).toEqual(['all', '/clients']);
  await step(-1);
  expect(now()).toEqual(['attention', '/clients?show=attention']);
});

it('starts fresh from the menu right after a Back', async () => {
  open('/clients');
  push('/clients/c1');
  choose('attention');
  await step(-1);
  push('/clients');
  expect(now()).toEqual(['all', '/clients']);
});

it('carries the filter to a client opened by a link without one', () => {
  open('/clients?show=attention');
  push('/clients/c1/progress');
  expect(now()).toEqual(['attention', '/clients/c1/progress?show=attention']);
});
