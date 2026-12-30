import { QueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { configureApiClient, type Restriction } from '@gymos/contracts';
import * as app from './index';

const { qk } = app;

const restrictions: Restriction[] = [{ type: 'ALLERGY_SEVERE', code: 'allergen:peanut' }];

// Each row: the factory's options, the key the hook has always used, the request its queryFn makes.
const cases: [string, { queryKey: readonly unknown[] }, readonly unknown[], string, string][] = [
  ['me', app.meQueryOptions(), qk.me, 'GET', '/v1/me'],
  ['publicConfig', app.publicConfigQueryOptions(), qk.config, 'GET', '/v1/config/public'],
  [
    'mealInstructions',
    app.mealInstructionsQueryOptions(),
    qk.mealInstructions,
    'GET',
    '/v1/me/meal-instructions',
  ],
  ['clients', app.clientsQueryOptions('al'), qk.clients('al'), 'GET', '/v1/clients?q=al'],
  [
    'clientDetail',
    app.clientDetailQueryOptions('c1'),
    qk.clientDetail('c1'),
    'GET',
    '/v1/clients/c1',
  ],
  ['vitals', app.vitalsQueryOptions('c1'), qk.vitals('c1'), 'GET', '/v1/clients/c1/vitals'],
  ['clientNotes', app.clientNotesQueryOptions('c1'), qk.notes('c1'), 'GET', '/v1/clients/c1/notes'],
  ['dueCheckIns', app.dueCheckInsQueryOptions(), qk.dueCheckIns, 'GET', '/v1/check-ins'],
  [
    'clientCheckIns',
    app.clientCheckInsQueryOptions('c1'),
    qk.clientCheckIns('c1'),
    'GET',
    '/v1/clients/c1/check-ins',
  ],
  [
    'clientProgress',
    app.clientProgressQueryOptions('c1'),
    qk.progress('c1'),
    'GET',
    '/v1/clients/c1/progress',
  ],
  ['checkIn', app.checkInQueryOptions('k1'), qk.checkIn('k1'), 'GET', '/v1/check-ins/k1'],
  ['plan', app.planQueryOptions('p1'), qk.plan('p1'), 'GET', '/v1/meal-plans/p1'],
  [
    'planVersions',
    app.planVersionsQueryOptions('c1'),
    qk.plans('c1'),
    'GET',
    '/v1/clients/c1/meal-plans',
  ],
  [
    'planResults',
    app.planResultsQueryOptions('c1'),
    qk.planResults('c1'),
    'GET',
    '/v1/clients/c1/meal-plans/results',
  ],
  [
    'planDrift',
    app.planDriftQueryOptions('p1'),
    qk.planDrift('p1'),
    'GET',
    '/v1/meal-plans/p1/drift',
  ],
  ['planDiff', app.planDiffQueryOptions('p1'), qk.planDiff('p1'), 'GET', '/v1/meal-plans/p1/diff'],
  [
    'dietaryPreview',
    app.dietaryPreviewQueryOptions('c1', restrictions),
    qk.dietaryPreview('c1', restrictions),
    'POST',
    '/v1/clients/c1/dietary-profile/preview',
  ],
  ['foods', app.foodsQueryOptions('rice'), qk.foods('rice'), 'GET', '/v1/foods?q=rice'],
  [
    'foods for a client',
    app.foodsQueryOptions('rice', 'c1'),
    qk.foods('rice', 'c1'),
    'GET',
    '/v1/foods?q=rice&clientId=c1',
  ],
  ['notifications', app.notificationsQueryOptions(), qk.notifications, 'GET', '/v1/notifications'],
  [
    'unreadCount',
    app.unreadCountQueryOptions(),
    qk.unread,
    'GET',
    '/v1/notifications/unread-count',
  ],
  ['today', app.todayQueryOptions('all'), qk.today('all'), 'GET', '/v1/today?scope=all'],
  ['intakeDrafts', app.intakeDraftsQueryOptions(), qk.intakeDrafts, 'GET', '/v1/intake-drafts'],
  [
    'intakeDraft',
    app.intakeDraftQueryOptions('d1'),
    qk.intakeDraft('d1'),
    'GET',
    '/v1/intake-drafts/d1',
  ],
];

// Compile-time: web reads these with useSuspenseQuery, whose types reject `enabled`.
export const useSuspenseTypeCheck = () => [
  useSuspenseQuery(app.meQueryOptions()),
  useSuspenseQuery(app.planQueryOptions('p1')),
  useSuspenseQuery(app.todayQueryOptions('all')),
  useSuspenseQuery(app.foodsQueryOptions('rice')),
  useSuspenseQuery(app.clientsQueryOptions('al')),
];

describe('query options: one source for the web (suspense) and native (useQuery) hooks', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each(cases)(
    '%s keeps the hook key and calls the same endpoint',
    async (_n, options, key, method, url) => {
      const fetchMock = vi.fn<typeof fetch>(() =>
        Promise.resolve(new Response('{}', { status: 200 })),
      );
      vi.stubGlobal('fetch', fetchMock);
      configureApiClient({ baseUrl: '', getAccessToken: () => null });

      expect(options.queryKey).toEqual(key);
      await new QueryClient().query(options);

      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(fetchMock).toHaveBeenCalledWith(url, expect.objectContaining({ method }));
    },
  );

  it('sends the dietary preview restrictions in the public request shape', async () => {
    const fetchMock = vi.fn<typeof fetch>(() => Promise.resolve(Response.json({})));
    vi.stubGlobal('fetch', fetchMock);
    configureApiClient({ baseUrl: '', getAccessToken: () => null });
    await new QueryClient().query(app.dietaryPreviewQueryOptions('c1', restrictions));

    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      '/v1/clients/c1/dietary-profile/preview',
      expect.objectContaining({ method: 'POST', body: JSON.stringify({ restrictions }) }),
    );
  });

  it('reads the settings past the browser cache when asked for fresh ones, under the same key', async () => {
    const fetchMock = vi.fn(() => Promise.resolve(Response.json({})));
    vi.stubGlobal('fetch', fetchMock);
    configureApiClient({ baseUrl: '' });
    const options = app.freshPublicConfigQueryOptions();
    expect(options).toMatchObject({ queryKey: qk.config, staleTime: 0 });
    await new QueryClient().query(options);
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      '/v1/config/public',
      expect.objectContaining({ cache: 'reload' }),
    );
  });

  it('keeps each hook behaviour that is not the key or function', () => {
    expect(app.meQueryOptions()).toMatchObject({
      staleTime: 300_000,
      gcTime: 1_800_000,
      refetchOnWindowFocus: false,
    });
    expect(app.publicConfigQueryOptions().staleTime).toBe(300_000);
    expect(app.dueCheckInsQueryOptions().refetchInterval).toBe(60_000);
    expect(app.unreadCountQueryOptions().refetchInterval).toBe(30_000);
    expect(app.foodsQueryOptions().staleTime).toBe(300_000);
    expect(app.pulseQueryOptions(new QueryClient())).toMatchObject({ staleTime: Infinity });
  });

  it('has no `enabled`: useSuspenseQuery rejects it, and the nullable hooks add it themselves', () => {
    for (const [, options] of cases) expect(options).not.toHaveProperty('enabled');
  });

  it('keys the pulse by scope', () => {
    expect(app.pulseQueryOptions(new QueryClient(), 'all').queryKey).toEqual(qk.pulse('all'));
  });
});
