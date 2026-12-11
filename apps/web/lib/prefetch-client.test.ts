import { hydrate, QueryClient, type QueryKey } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  qk,
  useClientCheckIns,
  useClientDetail,
  useClientProgress,
  usePlan,
  usePlanDiff,
  usePlanDrift,
  usePlanVersions,
  useVitals,
} from '@gymos/app/api';
import {
  dehydrateClientOverview,
  dehydrateClientPlan,
  dehydrateClientProfile,
  dehydrateClientProgress,
  dehydrateClientRecord,
} from './prefetch-client';
import { type FetchLike } from './prefetch-coach';

vi.mock('@tanstack/react-query', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  // Outside React a hook can't run; handing back its options exposes the key and fetcher it uses.
  useQuery: (options: unknown) => options,
}));

const ORIGIN = 'http://api.test';
const ID = '6f1c2a54-8d3e-4b7a-9c10-2e5d8f4a1b90';
const REVIEW_PLAN = 'plan-needs-review';
const plans = [
  { id: 'plan-live', status: 'PUBLISHED' },
  { id: REVIEW_PLAN, status: 'NEEDS_REVIEW' },
];
const bodies: Record<string, unknown> = {
  [`/v1/clients/${ID}`]: { client: { id: ID, name: 'Adnan' }, plans },
  [`/v1/clients/${ID}/vitals`]: { items: [{ id: 'v1', weightKg: 88 }] },
  [`/v1/clients/${ID}/check-ins`]: { items: [{ id: 'c1' }] },
  [`/v1/clients/${ID}/progress`]: { today: '2026-11-30', goal: null, events: [] },
  [`/v1/clients/${ID}/meal-plans`]: { items: plans },
  [`/v1/meal-plans/${REVIEW_PLAN}`]: { plan: { id: REVIEW_PLAN }, items: [] },
  [`/v1/meal-plans/${REVIEW_PLAN}/drift`]: {
    planId: REVIEW_PLAN,
    options: [],
    optionsInRange: 0,
    macroTolerancePct: 10,
    kcalTolerancePct: 5,
  },
  [`/v1/meal-plans/${REVIEW_PLAN}/diff`]: { planId: REVIEW_PLAN, live: null, entries: [] },
};

const jsonResponse = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

/** Serves `bodies` (or `statuses`' code per path) and records each path the helper asks for. */
const serve = (statuses: Record<string, number> = {}) => {
  const paths: string[] = [];
  const fetchImpl: FetchLike = (input) => {
    const path = input.slice(ORIGIN.length);
    paths.push(path);
    return Promise.resolve(jsonResponse(statuses[path] ?? 200, bodies[path] ?? {}));
  };
  return { paths, fetchImpl };
};

/** The key a screen hook reads and the path its contracts client call fetches. */
const hookRead = async (options: unknown) => {
  const { queryKey, queryFn } = options as { queryKey: QueryKey; queryFn: () => Promise<unknown> };
  const fetchMock = vi.fn((_url: string) => Promise.resolve(jsonResponse(200, {})));
  vi.stubGlobal('fetch', fetchMock);
  await queryFn();
  return { queryKey, path: fetchMock.mock.calls[0]?.[0] ?? '' };
};

type Helper = typeof dehydrateClientRecord;
const run = (helper: Helper, fetchImpl: FetchLike, cookieHeader = 'gymos_access=ok') =>
  helper({ cookieHeader, clientId: ID, fetchImpl, apiOrigin: ORIGIN });

const record = () => [useClientDetail(ID)];
const hub = () => [useClientDetail(ID), useVitals(ID), useClientCheckIns(ID)];
const helpers: [string, Helper, () => unknown[]][] = [
  ['record', dehydrateClientRecord, record],
  ['hub overview', dehydrateClientOverview, hub],
  ['progress', dehydrateClientProgress, () => [...hub(), useClientProgress(ID)]],
  ['profile', dehydrateClientProfile, record],
  // The plan PlanScreen opens first: NEEDS_REVIEW over PUBLISHED (pickPreferredPlanId).
  [
    'plan',
    dehydrateClientPlan,
    () => [
      useClientDetail(ID),
      usePlanVersions(ID),
      usePlan(REVIEW_PLAN),
      usePlanDrift(REVIEW_PLAN),
      usePlanDiff(REVIEW_PLAN),
    ],
  ],
];

describe('client route prefetch helpers', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each(helpers)(
    "%s: hydrates every query its screen reads, under the hooks' keys and paths",
    async (_name, helper, reads) => {
      const expected = [];
      for (const options of reads()) expected.push(await hookRead(options));

      const { paths, fetchImpl } = serve();
      const state = await run(helper, fetchImpl);

      expect([...paths].sort()).toEqual(expected.map((e) => e.path).sort());
      expect(state.queries).toHaveLength(expected.length);
      const client = new QueryClient();
      hydrate(client, state);
      for (const { queryKey, path } of expected) {
        expect(client.getQueryData(queryKey), path).toEqual(bodies[path]);
      }
    },
  );

  it('progress: the series hook reads its own path under a key per client', async () => {
    expect(await hookRead(useClientProgress(ID))).toEqual({
      queryKey: ['progress', ID],
      path: `/v1/clients/${ID}/progress`,
    });
    expect(qk.progress('a')).not.toEqual(qk.progress('b'));
  });

  it("plan: drift and diff sit under the plan's key, and every plan under allPlans", async () => {
    const client = new QueryClient();
    const keys = [qk.planDrift('p1'), qk.planDiff('p1'), qk.planDrift('p2'), qk.planDiff('p2')];
    for (const key of keys) client.setQueryData(key, {});
    const invalidated = () => keys.map((key) => client.getQueryState(key)?.isInvalidated);
    await client.invalidateQueries({ queryKey: qk.plan('p1') });
    expect(invalidated()).toEqual([true, true, false, false]);
    await client.invalidateQueries({ queryKey: qk.allPlans });
    expect(invalidated()).toEqual([true, true, true, true]);
  });

  it.each(helpers)('%s: fetches nothing without a session cookie', async (_name, helper) => {
    const state = await run(
      helper,
      () => {
        throw new Error('must not fetch');
      },
      ' ',
    );
    expect(state.queries).toEqual([]);
  });

  it.each(helpers)(
    "%s: caches nothing for another coach's client (the API answers 404 to every read)",
    async (_name, helper) => {
      const { fetchImpl } = serve(Object.fromEntries(Object.keys(bodies).map((p) => [p, 404])));
      expect((await run(helper, fetchImpl)).queries).toEqual([]);
    },
  );

  it.each([401, 403])(
    'leaves the whole cache empty on a %i from any one request',
    async (status) => {
      const overview = serve({ [`/v1/clients/${ID}/vitals`]: status });
      expect((await run(dehydrateClientOverview, overview.fetchImpl)).queries).toEqual([]);
      // The plan's own request fails after the record succeeded: the record goes too.
      const plan = serve({ [`/v1/meal-plans/${REVIEW_PLAN}`]: status });
      expect((await run(dehydrateClientPlan, plan.fetchImpl)).queries).toEqual([]);
    },
  );

  it('leaves out only the query that failed otherwise, so its hook fetches it', async () => {
    const { fetchImpl } = serve({ [`/v1/clients/${ID}/vitals`]: 500 });
    const state = await run(dehydrateClientOverview, fetchImpl);
    expect(state.queries.map((q) => q.queryKey)).toEqual([
      ['clients', 'detail', ID],
      ['check-ins', ID],
    ]);
  });

  it('plan: without a record there is no plan to pick, and none is fetched', async () => {
    const { paths, fetchImpl } = serve({ [`/v1/clients/${ID}`]: 500 });
    const state = await run(dehydrateClientPlan, fetchImpl);
    expect(state.queries.map((q) => q.queryKey)).toEqual([['plans', ID]]);
    expect([...paths].sort()).toEqual([`/v1/clients/${ID}`, `/v1/clients/${ID}/meal-plans`]);
  });

  it('plan: a client with no plans caches the record and the empty version list', async () => {
    const paths: string[] = [];
    const state = await run(dehydrateClientPlan, (input) => {
      paths.push(input);
      return Promise.resolve(jsonResponse(200, { client: { id: ID }, plans: [], items: [] }));
    });
    expect([...paths].sort()).toEqual([
      `${ORIGIN}/v1/clients/${ID}`,
      `${ORIGIN}/v1/clients/${ID}/meal-plans`,
    ]);
    expect(state.queries.map((q) => q.queryKey)).toEqual([
      ['clients', 'detail', ID],
      ['plans', ID],
    ]);
  });

  it('lets a rejected fetch reject the helper instead of hiding it', async () => {
    await expect(
      run(dehydrateClientOverview, () => Promise.reject(new Error('api unreachable'))),
    ).rejects.toThrow('api unreachable');
  });
});
