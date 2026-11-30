import { dehydrate, QueryClient, type DehydratedState, type QueryKey } from '@tanstack/react-query';
import { pickPreferredPlanId, qk } from '@gymos/app/api';
import { type ClientDetail } from '@gymos/contracts';
import { defaultOrigin, isAuthBlockedStatus, serverApiGet, type FetchLike } from './prefetch-coach';

export type ClientPrefetchInput = {
  cookieHeader: string;
  clientId: string;
  fetchImpl?: FetchLike;
  apiOrigin?: string;
};

type Read = { queryKey: QueryKey; path: string };

const recordRead = (id: string): Read => ({
  queryKey: qk.clientDetail(id),
  path: `/v1/clients/${id}`,
});
// The hub (`ClientDetailScreen`) reads these three on every tab. `me` comes from the coach
// layout's prefetch, and the public config from the browser's cache of the API's response.
const hubReads = (id: string): Read[] => [
  recordRead(id),
  { queryKey: qk.vitals(id), path: `/v1/clients/${id}/vitals` },
  { queryKey: qk.clientCheckIns(id), path: `/v1/clients/${id}/check-ins` },
];

/**
 * Fetches `reads` into `queryClient` with the session cookie. Returns false on a 401 or 403 from
 * any of them (the caller then caches nothing); any other failure leaves that one query out, so
 * the screen's hook fetches it and shows its own loading or error state.
 */
const load = async (
  queryClient: QueryClient,
  reads: Read[],
  { cookieHeader, fetchImpl = fetch, apiOrigin = defaultOrigin() }: ClientPrefetchInput,
): Promise<boolean> => {
  const results = await Promise.all(
    reads.map(async (read) => ({
      read,
      result: await serverApiGet(read.path, cookieHeader, fetchImpl, apiOrigin),
    })),
  );
  if (results.some(({ result }) => !result.ok && isAuthBlockedStatus(result.status))) return false;
  for (const { read, result } of results) {
    if (result.ok) queryClient.setQueryData(read.queryKey, result.data);
  }
  return true;
};

const dehydrateReads = async (
  input: ClientPrefetchInput,
  reads: Read[],
): Promise<DehydratedState> => {
  const queryClient = new QueryClient();
  if (input.cookieHeader.trim() === '') return dehydrate(queryClient);
  return (await load(queryClient, reads, input))
    ? dehydrate(queryClient)
    : dehydrate(new QueryClient());
};

/** The client record (`useClientDetail`), for F10's `clients/[clientId]/layout.tsx` header. */
export const dehydrateClientRecord = (input: ClientPrefetchInput) =>
  dehydrateReads(input, [recordRead(input.clientId)]);

/** The hub overview: the record, vitals and check-ins. */
export const dehydrateClientOverview = (input: ClientPrefetchInput) =>
  dehydrateReads(input, hubReads(input.clientId));

/**
 * Progress: the progress series (`useClientProgress`), plus the record, vitals and check-ins that
 * the Journey and History tabs read until S05 moves them onto the series.
 */
export const dehydrateClientProgress = (input: ClientPrefetchInput) =>
  dehydrateReads(input, [
    ...hubReads(input.clientId),
    { queryKey: qk.progress(input.clientId), path: `/v1/clients/${input.clientId}/progress` },
  ]);

/** Profile: the hub's identity and contact facts all come from the record. */
export const dehydrateClientProfile = (input: ClientPrefetchInput) =>
  dehydrateReads(input, [recordRead(input.clientId)]);

/**
 * Plan: the record and the version list, then the plan `PlanScreen` opens first, picked by the
 * same rule, with its drift and its diff against the live version.
 */
export const dehydrateClientPlan = async (input: ClientPrefetchInput): Promise<DehydratedState> => {
  const queryClient = new QueryClient();
  if (input.cookieHeader.trim() === '') return dehydrate(queryClient);
  const versionsRead = {
    queryKey: qk.plans(input.clientId),
    path: `/v1/clients/${input.clientId}/meal-plans`,
  };
  if (!(await load(queryClient, [recordRead(input.clientId), versionsRead], input))) {
    return dehydrate(new QueryClient());
  }
  const detail = queryClient.getQueryData<ClientDetail>(qk.clientDetail(input.clientId));
  const planId = detail === undefined ? null : pickPreferredPlanId(detail.plans);
  const planRead =
    planId === null
      ? []
      : [
          { queryKey: qk.plan(planId), path: `/v1/meal-plans/${planId}` },
          { queryKey: qk.planDrift(planId), path: `/v1/meal-plans/${planId}/drift` },
          { queryKey: qk.planDiff(planId), path: `/v1/meal-plans/${planId}/diff` },
        ];
  if (!(await load(queryClient, planRead, input))) return dehydrate(new QueryClient());
  return dehydrate(queryClient);
};
