// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { api, ApiError, type ClientDetail } from '@gymos/contracts';

const shown = vi.hoisted(() => ({ pathname: '/clients' }));
vi.mock('next/navigation', () => ({ usePathname: () => shown.pathname }));
vi.mock('@gymos/app/features/not-found/not-found-deck-screen', () => ({
  NotFoundDeckScreen: () => <p>NOT FOUND</p>,
}));
vi.mock('@gymos/app/features/clients/clients-deck', () => ({
  ClientsDeck: ({ pathname }: { pathname: string }) => {
    const [filter, setFilter] = useState('all');
    return <button onClick={() => setFilter('new')}>{`${pathname} ${filter}`}</button>;
  },
}));

const { ClientsUrlDeck } = await import('../app/(coach)/(viewport)/clients/clients-url-deck');

let root: Root;
let queries: QueryClient;
const go = async (pathname: string) => {
  shown.pathname = pathname;
  act(() =>
    root.render(
      <QueryClientProvider client={queries}>
        <ClientsUrlDeck />
      </QueryClientProvider>,
    ),
  );
  await act(async () => {
    await new Promise((done) => setTimeout(done, 20));
  });
};

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  queries = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  root = createRoot(document.body.appendChild(document.createElement('div')));
});
afterEach(() => {
  act(() => root.unmount());
  document.body.innerHTML = '';
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const knownClient = (): Promise<ClientDetail> =>
  Promise.resolve({
    client: {
      id: 'c1',
      name: 'Demo Client',
      sex: 'F',
      dob: null,
      phone: null,
      email: null,
      heightCm: null,
      activityLevel: null,
      medicalFlags: null,
      intake: null,
      status: 'active',
      createdAt: '2026-12-21T09:00:00Z',
    },
    goal: null,
    latestWeightKg: null,
    goalProgressPct: null,
    status: null,
    dietaryProfile: null,
    plans: [],
    recentCheckIns: [],
  });

it('keeps the list and its filter as a client opens beside it and closes', async () => {
  const detail = vi.spyOn(api.clients, 'detail').mockImplementation(knownClient);
  await go('/clients');
  expect(detail).not.toHaveBeenCalled();
  const list = document.querySelector('button');
  await go('/clients/c1');
  act(() => list?.click());
  await go('/clients');
  expect(document.querySelector('button')).toBe(list);
  expect(document.body.textContent).toBe('/clients new');
});

it('leaves the 404 of an unknown client for the list', async () => {
  vi.spyOn(api.clients, 'detail').mockRejectedValue(new ApiError(404, 'NOT_FOUND', 'Not found'));
  await go('/clients/c1');
  expect(document.body.textContent).toBe('NOT FOUND');
  await go('/clients');
  expect(document.body.textContent).toBe('/clients all');
});
