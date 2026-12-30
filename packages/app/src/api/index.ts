import {
  hashKey,
  infiniteQueryOptions,
  keepPreviousData,
  MutationObserver,
  queryOptions,
  useInfiniteQuery,
  useIsMutating,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from '@tanstack/react-query';
import {
  api,
  ApiError,
  type ClientDetail,
  type ClientScope,
  type DietaryPreview,
  type IntakeDraft,
  type IntakeDraftInput,
  type Me,
  type Notification,
  type OnboardClientInput,
  type OnboardClientResult,
  type PlanOp,
  type PlanWithItems,
  type PublishPlanBody,
  type Restriction,
  type RosterQuery,
  type SaveActiveGoalInput,
  type ShownFood,
  type ShownPortion,
  type SignedClientIntake,
  type UnitPrefs,
  type UpdateMeInput,
  type Vitals,
} from '@gymos/contracts';
import { ageYearsFromDob } from '../lib/goal-preview';
import { failedSaveMeta, type FailedSave } from './failed-save';
import { hasFirstTryArrived, isAlreadySaved, lostSaveCause, NotSentError } from './lost-save';
import { markNotices, unmarkNotices } from './notification-marks';
import type { PulseSnapshot } from './pulse';
import { qk } from './query-keys';

export { qk };
export type { ClientScope } from '@gymos/contracts';
export { pickPreferredPlanId } from './preferred-plan';
export { pulseQueryOptions, usePulse } from './use-pulse';

/*
 * Every read hook is `useQuery(xQueryOptions(...))`. Web screens read the same options with
 * `useSuspenseQuery`, native keeps `useQuery`, and both share one key and one function. The
 * options carry no `enabled` (useSuspenseQuery rejects it): hooks that wait add it themselves.
 */

export const meQueryOptions = () =>
  queryOptions({
    queryKey: qk.me,
    queryFn: api.me.get,
    // Cookie lasts 30d; avoid refetching on every focus / soft nav.
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
    refetchOnWindowFocus: false,
  });

export const useMe = (enabled = true) => useQuery({ ...meQueryOptions(), enabled });

export const publicConfigQueryOptions = () =>
  queryOptions({ queryKey: qk.config, queryFn: api.publicConfig, staleTime: 300_000 });

export const freshPublicConfigQueryOptions = () =>
  queryOptions({ queryKey: qk.config, queryFn: api.freshPublicConfig, staleTime: 0 });

export const usePublicConfig = (enabled = true) =>
  useQuery({ ...publicConfigQueryOptions(), enabled });

export type UnitPick = { unit: keyof UnitPrefs; value: UnitPrefs[keyof UnitPrefs] };

export const useUpdateMe = (failedSave?: FailedSave) => {
  const queryClient = useQueryClient();
  return useMutation({
    ...(failedSave === undefined
      ? {}
      : {
          networkMode: 'always' as const,
          scope: { id: 'account-units' },
          meta: failedSaveMeta(failedSave),
        }),
    mutationFn: (sent: UpdateMeInput | UnitPick) => {
      if (!('unit' in sent)) return api.me.update(sent);
      const held = queryClient.getQueryData<Me>(qk.me);
      if (held === undefined)
        throw new NotSentError('Account: unit save without loaded data', false);
      return api.me.update({ unitPrefs: { ...held.unitPrefs, [sent.unit]: sent.value } });
    },
    onSuccess: (data) => {
      queryClient.setQueryData(qk.me, data);
    },
  });
};

export const mealInstructionsQueryOptions = () =>
  queryOptions({ queryKey: qk.mealInstructions, queryFn: api.me.mealInstructions.get });

export const useMealInstructions = () => useQuery(mealInstructionsQueryOptions());

export const useSaveMealInstructions = (failedSave?: FailedSave) => {
  const queryClient = useQueryClient();
  const cancelReads = () => queryClient.cancelQueries({ queryKey: qk.mealInstructions });
  return useMutation({
    ...(failedSave === undefined
      ? {}
      : { networkMode: 'always' as const, meta: failedSaveMeta(failedSave) }),
    mutationFn: (text: string) => api.me.mealInstructions.put(text),
    onMutate: cancelReads,
    onSuccess: async (data) => {
      await cancelReads();
      const { instructions } = data;
      queryClient.setQueryData(mealInstructionsQueryOptions().queryKey, (held) =>
        held?.instructions && held.instructions.version > instructions.version
          ? held
          : { instructions },
      );
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: qk.mealInstructions });
    },
  });
};

export const clientsQueryOptions = (q?: string) =>
  queryOptions({
    queryKey: qk.clients(q),
    queryFn: () => api.clients.list(q),
    placeholderData: keepPreviousData,
  });

export const useClients = (q?: string) => useQuery(clientsQueryOptions(q));

/**
 * Roster v2 in keyset pages of 50; shared by the hook and server prefetch. `query.scope` is the
 * Mine / All coaches choice (the server's default when absent); each scope is cached apart.
 */
export const rosterQueryOptions = (query: Omit<RosterQuery, 'cursor' | 'position'> = {}) =>
  infiniteQueryOptions({
    queryKey: qk.roster(query),
    queryFn: ({ pageParam }) =>
      api.clients.roster(pageParam === null ? query : { ...query, cursor: pageParam }),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
    placeholderData: keepPreviousData,
  });

export const useRoster = (query: Omit<RosterQuery, 'cursor' | 'position'> = {}) =>
  useInfiniteQuery(rosterQueryOptions(query));

export const clientDetailQueryOptions = (clientId: string) =>
  queryOptions({
    queryKey: qk.clientDetail(clientId),
    queryFn: () => api.clients.detail(clientId),
  });

export const useClientDetail = (clientId: string | null) =>
  useQuery({ ...clientDetailQueryOptions(clientId ?? 'none'), enabled: clientId !== null });

export const vitalsQueryOptions = (clientId: string) =>
  queryOptions({ queryKey: qk.vitals(clientId), queryFn: () => api.vitals.list(clientId) });

export const useVitals = (clientId: string) => useQuery(vitalsQueryOptions(clientId));

/** A client's coach notes, newest first (client page 5.7, 5.10). */
export const clientNotesQueryOptions = (clientId: string) =>
  queryOptions({ queryKey: qk.notes(clientId), queryFn: () => api.notes.list(clientId) });

export const useClientNotes = (clientId: string) => useQuery(clientNotesQueryOptions(clientId));

/** Saves a note; the client's notes and Today's cards (which show the newest three) refresh. */
export const useCreateNote = <
  Sent extends { typed: { html: string; writtenAt: string; key: string } },
>(
  clientId: string,
  failedSave: FailedSave,
  onAnswer?: (sent: Sent, isSaved: boolean, savedId?: string) => void,
) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ typed }: Sent) =>
      api.notes.create(clientId, typed.html, typed.writtenAt, typed.key),
    networkMode: 'always',
    meta: failedSaveMeta(failedSave),
    onSuccess: (note, sent) => onAnswer?.(sent, true, note.id),
    onError: (error, sent) => onAnswer?.(sent, isAlreadySaved(error)),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: qk.notes(clientId) });
      void queryClient.invalidateQueries({ queryKey: qk.today() });
    },
  });
};

export const dueCheckInsQueryOptions = () =>
  queryOptions({ queryKey: qk.dueCheckIns, queryFn: api.checkIns.due, refetchInterval: 60_000 });

export const useDueCheckIns = () => useQuery(dueCheckInsQueryOptions());

export const clientCheckInsQueryOptions = (clientId: string) =>
  queryOptions({
    queryKey: qk.clientCheckIns(clientId),
    queryFn: () => api.checkIns.forClient(clientId),
  });

export const useClientCheckIns = (clientId: string) =>
  useQuery(clientCheckInsQueryOptions(clientId));

/** Progress (S05): check-ins, vitals and plan publishes on one time axis, with the goal. */
export const clientProgressQueryOptions = (clientId: string) =>
  queryOptions({ queryKey: qk.progress(clientId), queryFn: () => api.clients.progress(clientId) });

export const useClientProgress = (clientId: string) =>
  useQuery(clientProgressQueryOptions(clientId));

export const checkInQueryOptions = (checkInId: string) =>
  queryOptions({ queryKey: qk.checkIn(checkInId), queryFn: () => api.checkIns.get(checkInId) });

/** One check-in; `null` waits (the check-in form has no saved one until its first save). */
export const useCheckIn = (checkInId: string | null) =>
  useQuery({ ...checkInQueryOptions(checkInId ?? 'none'), enabled: checkInId !== null });

export const planQueryOptions = (planId: string) =>
  queryOptions({ queryKey: qk.plan(planId), queryFn: () => api.plans.get(planId) });

export const usePlan = (planId: string | null) =>
  useQuery({ ...planQueryOptions(planId ?? 'none'), enabled: planId !== null });

/** Every plan version of the client, newest first, with its status (F7.5). */
export const planVersionsQueryOptions = (clientId: string) =>
  queryOptions({ queryKey: qk.plans(clientId), queryFn: () => api.plans.list(clientId) });

export const usePlanVersions = (clientId: string) => useQuery(planVersionsQueryOptions(clientId));

export const planResultsQueryOptions = (clientId: string) =>
  queryOptions({ queryKey: qk.planResults(clientId), queryFn: () => api.plans.results(clientId) });

export const usePlanResults = (clientId: string) => useQuery(planResultsQueryOptions(clientId));

/** Each day of the version against its targets, and the days within band (F7.5). */
export const planDriftQueryOptions = (planId: string) =>
  queryOptions({ queryKey: qk.planDrift(planId), queryFn: () => api.plans.drift(planId) });

export const usePlanDrift = (planId: string | null) =>
  useQuery({ ...planDriftQueryOptions(planId ?? 'none'), enabled: planId !== null });

/** The version's changes from the client's live version (F7.5). */
export const planDiffQueryOptions = (planId: string) =>
  queryOptions({ queryKey: qk.planDiff(planId), queryFn: () => api.plans.diff(planId) });

export const usePlanDiff = (planId: string | null) =>
  useQuery({ ...planDiffQueryOptions(planId ?? 'none'), enabled: planId !== null });

/** What saving `restrictions` would flag, without writing (F7.6). */
export const dietaryPreviewQueryOptions = (clientId: string, restrictions: Restriction[]) =>
  queryOptions({
    queryKey: qk.dietaryPreview(clientId, restrictions),
    queryFn: () => api.dietary.preview(clientId, restrictions),
  });

/** `null` fetches nothing. */
export const useDietaryPreview = (clientId: string, restrictions: Restriction[] | null) =>
  useQuery({
    ...dietaryPreviewQueryOptions(clientId, restrictions ?? []),
    enabled: restrictions !== null,
  });

export const foodsQueryOptions = (q?: string, clientId?: string) =>
  queryOptions({
    queryKey: qk.foods(q, clientId),
    queryFn: () => api.foods.list(q, clientId),
    staleTime: 300_000,
    placeholderData: keepPreviousData,
  });

export const useFoods = (q?: string, clientId?: string) => useQuery(foodsQueryOptions(q, clientId));

export const notificationsQueryOptions = () =>
  queryOptions({ queryKey: qk.notifications, queryFn: api.notifications.list });

export const useNotifications = () => useQuery(notificationsQueryOptions());

export const unreadCountQueryOptions = () =>
  queryOptions({
    queryKey: qk.unread,
    queryFn: api.notifications.unreadCount,
    refetchInterval: 30_000,
  });

export const useUnreadCount = () => useQuery(unreadCountQueryOptions());

/** The coach's Today queue. It doesn't poll: `usePulse` invalidates it when something changes. */
export const todayQueryOptions = (scope?: ClientScope) =>
  queryOptions({ queryKey: qk.today(scope), queryFn: () => api.today(scope) });

/** `enabled: false` never fetches (Today's dev fixtures stand in for it). */
export const useToday = (scope?: ClientScope, enabled = true) =>
  useQuery({ ...todayQueryOptions(scope), enabled });

const invalidateClient = (queryClient: ReturnType<typeof useQueryClient>, clientId: string) => {
  void queryClient.invalidateQueries({ queryKey: qk.clientDetail(clientId) });
  void queryClient.invalidateQueries({ queryKey: qk.clients() });
  void queryClient.invalidateQueries({ queryKey: qk.rosterAll });
  void queryClient.invalidateQueries({ queryKey: qk.vitals(clientId) });
  void queryClient.invalidateQueries({ queryKey: qk.progress(clientId) });
  void queryClient.invalidateQueries({ queryKey: qk.plans(clientId) });
  void queryClient.invalidateQueries({ queryKey: qk.clientCheckIns(clientId) });
  void queryClient.invalidateQueries({ queryKey: qk.dueCheckIns });
  void queryClient.invalidateQueries({ queryKey: qk.unread });
  void queryClient.invalidateQueries({ queryKey: qk.today() });
  void queryClient.invalidateQueries({ queryKey: qk.pulse() });
};

export const useCreateClient = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: api.clients.create,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: qk.clients() });
      void queryClient.invalidateQueries({ queryKey: qk.rosterAll });
    },
  });
};

export type OnboardClientVars = OnboardClientInput & {
  idempotencyKey?: string;
  signal?: AbortSignal;
};

export const refreshOnboarded = (queryClient: QueryClient, clientId: string, draftId?: string) => {
  invalidateClient(queryClient, clientId);
  if (draftId !== undefined) queryClient.removeQueries({ queryKey: qk.intakeDraft(draftId) });
  void queryClient.invalidateQueries({ queryKey: qk.intakeDrafts });
};

/** Onboarding's mutation; apart from the hook so tests can run it without React. */
export const onboardClientOptions = (queryClient: QueryClient) => ({
  mutationFn: ({ idempotencyKey, signal, ...input }: OnboardClientVars) =>
    api.clients.onboard(input, idempotencyKey, signal),
  onSuccess: (data: OnboardClientResult, input: OnboardClientInput) =>
    refreshOnboarded(queryClient, data.client.id, input.draftId),
});

export type DraftClient = { id: string; name: string; signedAt: string | null };

const NO_SUCH_CLIENT = ['NOT_FOUND', 'VALIDATION_FAILED'];

export const findDraftClient = async (
  draftId: string,
  signal: AbortSignal,
): Promise<DraftClient | null> => {
  try {
    const { client } = await api.clients.detail(draftId, signal);
    return { id: client.id, name: client.name, signedAt: client.intake?.signedAt ?? null };
  } catch (error) {
    if (error instanceof ApiError && NO_SUCH_CLIENT.includes(error.code)) return null;
    throw error;
  }
};

export const useOnboardClient = () => useMutation(onboardClientOptions(useQueryClient()));

/**
 * Signs an existing client's intake (F7.7, for S04's sheet). It refreshes the client record
 * either way: a 409 ALREADY_SIGNED means the cached record is stale.
 */
export const collectSignatureOptions = (queryClient: QueryClient, clientId: string) => ({
  mutationFn: (input: SignedClientIntake) => api.clients.collectSignature(clientId, input),
  onSettled: () => {
    void queryClient.invalidateQueries({ queryKey: qk.clientDetail(clientId) });
  },
});

export const useCollectSignature = (clientId: string) =>
  useMutation(collectSignatureOptions(useQueryClient(), clientId));

/** The signed-in coach's intake drafts, newest save first (F7.9). */
export const intakeDraftsQueryOptions = () =>
  queryOptions({
    queryKey: qk.intakeDrafts,
    queryFn: () => api.intakeDrafts.list(),
    networkMode: 'always',
    refetchOnReconnect: true,
  });

export const useIntakeDrafts = () => useQuery(intakeDraftsQueryOptions());

const INTAKE_DRAFT_TIMEOUT_MS = 30_000;
export const intakeDraftTimeout = () => AbortSignal.timeout(INTAKE_DRAFT_TIMEOUT_MS);

export const intakeDraftQueryOptions = (draftId: string) =>
  queryOptions({
    queryKey: qk.intakeDraft(draftId),
    queryFn: () => api.intakeDrafts.get(draftId, intakeDraftTimeout()),
    networkMode: 'always',
  });

export const findSavedDraft = async (
  { step, data }: IntakeDraftInput,
  signal: AbortSignal,
): Promise<IntakeDraft | null> => {
  const name = data.client?.name?.trim() ?? '';
  const { items } = await api.intakeDrafts.list(signal);
  for (const item of items) {
    if (item.step !== step || (item.clientName ?? '') !== name) continue;
    try {
      const draft = await api.intakeDrafts.get(item.id, signal);
      if (hashKey([draft.data]) === hashKey([data])) return draft;
    } catch (error) {
      if (!(error instanceof ApiError && error.code === 'NOT_FOUND')) throw error;
    }
  }
  return null;
};

/** One draft with its fields, to resume it; idle while `draftId` is null. */
export const useIntakeDraft = (draftId: string | null) =>
  useQuery({ ...intakeDraftQueryOptions(draftId ?? 'none'), enabled: draftId !== null });

export const draftClientQueryOptions = (draftId: string) =>
  queryOptions({
    queryKey: qk.draftClient(draftId),
    queryFn: () => findDraftClient(draftId, intakeDraftTimeout()),
    networkMode: 'always',
    staleTime: 0,
  });

export const useDraftClient = (draftId: string | null) =>
  useQuery({ ...draftClientQueryOptions(draftId ?? 'none'), enabled: draftId !== null });

/** Drafts show in their list, on Today and in the pulse counts. */
const invalidateDraftViews = (queryClient: QueryClient) => {
  void queryClient.invalidateQueries({ queryKey: qk.intakeDrafts });
  void queryClient.invalidateQueries({ queryKey: qk.today() });
  void queryClient.invalidateQueries({ queryKey: qk.pulse() });
};

/** Without `draftId` it creates the draft; with one it autosaves it (last write wins). */
export type SaveIntakeDraftVars = IntakeDraftInput & {
  draftId?: string;
  idempotencyKey?: string;
  signal?: AbortSignal;
};

export const saveIntakeDraftOptions = (queryClient: QueryClient) => ({
  mutationFn: ({
    draftId,
    idempotencyKey,
    signal = intakeDraftTimeout(),
    ...input
  }: SaveIntakeDraftVars) =>
    draftId === undefined
      ? api.intakeDrafts.create(input, idempotencyKey, signal)
      : api.intakeDrafts.update(draftId, input, signal),
  onSuccess: (draft: IntakeDraft) => {
    queryClient.setQueryData(qk.intakeDraft(draft.id), draft);
    invalidateDraftViews(queryClient);
  },
});

export const useSaveIntakeDraft = () => useMutation(saveIntakeDraftOptions(useQueryClient()));

export type DiscardIntakeDraftVars = { draftId: string; signal?: AbortSignal };

export const discardIntakeDraftOptions = (queryClient: QueryClient) => ({
  mutationFn: ({ draftId, signal = intakeDraftTimeout() }: DiscardIntakeDraftVars) =>
    api.intakeDrafts.discard(draftId, signal),
  onSuccess: (_: unknown, { draftId }: DiscardIntakeDraftVars) => {
    queryClient.removeQueries({ queryKey: qk.intakeDraft(draftId) });
    invalidateDraftViews(queryClient);
  },
});

export const forgetIntakeDraft = (queryClient: QueryClient, draftId: string) => {
  queryClient.removeQueries({ queryKey: qk.intakeDraft(draftId) });
  queryClient.setQueryData(intakeDraftsQueryOptions().queryKey, (list) =>
    list === undefined ? undefined : { items: list.items.filter((d) => d.id !== draftId) },
  );
  invalidateDraftViews(queryClient);
};

export const useDiscardIntakeDraft = () => useMutation(discardIntakeDraftOptions(useQueryClient()));

const heardWhenAway = (failedSave: FailedSave | undefined) =>
  failedSave === undefined
    ? {}
    : { networkMode: 'always' as const, meta: failedSaveMeta(failedSave) };

const readFile = async (
  read: Promise<Blob>,
  onFile: ((file: Blob) => void) | undefined,
): Promise<Blob> => {
  const file = await read;
  onFile?.(file);
  return file;
};

export const useDownloadCredentialsPdf = (clientId: string, failedSave?: FailedSave) =>
  useMutation({
    ...heardWhenAway(failedSave),
    mutationFn: (onFile?: (file: Blob) => void) =>
      readFile(api.clients.credentialsPdf(clientId), onFile),
  });

type HeldSent = { isHere: () => boolean };
type HeldSave<Calls, Sent extends HeldSent, Answer> = {
  send: (calls: Calls, sent: Sent) => Promise<Answer>;
  onSaved: (sent: Sent) => void;
};
export type HeldVitalsCalls = {
  record: (input: Record<string, number | string>) => Promise<unknown>;
  onFile: () => Promise<Vitals[]>;
};
export type HeldDietaryCalls = {
  filed: () => Promise<{ version: number; restrictions: Restriction[] }>;
  preview: (restrictions: Restriction[]) => Promise<DietaryPreview>;
  save: (list: {
    restrictions: Restriction[];
    version: number;
  }) => Promise<{ planFlagged: boolean }>;
};
export type HeldGoalCalls = {
  filed: () => Promise<ClientDetail>;
  save: (input: SaveActiveGoalInput) => Promise<unknown>;
};

const heldOptions = <Calls, Sent extends HeldSent, Answer>(
  calls: Calls,
  held: HeldSave<Calls, Sent, Answer>,
  refresh: () => void,
  failedSave: FailedSave,
) => ({
  mutationFn: (sent: Sent) => held.send(calls, sent),
  networkMode: 'always' as const,
  meta: failedSaveMeta(failedSave),
  onSuccess: (_answer: Answer, sent: Sent) => held.onSaved(sent),
  onSettled: (_answer: Answer | undefined, _error: unknown, sent: Sent) => {
    if (!sent.isHere()) refresh();
  },
});

export const useRecordVitals = (clientId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: Record<string, number | string | undefined>) =>
      api.vitals.record(clientId, input),
    onSuccess: () => invalidateClient(queryClient, clientId),
  });
};

export const useRecordVitalsHeld = <Sent extends HeldSent, Answer>(
  clientId: string,
  held: HeldSave<HeldVitalsCalls, Sent, Answer>,
  failedSave: FailedSave,
) => {
  const queryClient = useQueryClient();
  const refresh = () => invalidateClient(queryClient, clientId);
  const calls: HeldVitalsCalls = {
    record: (input) => api.vitals.record(clientId, input),
    onFile: async () => (await api.vitals.list(clientId)).items,
  };
  const { mutateAsync } = useMutation(heldOptions(calls, held, refresh, failedSave));
  const sayAgain = (sent: unknown, error: Error) => {
    const observer = new MutationObserver<never, Error, unknown>(queryClient, {
      mutationFn: () => Promise.reject(error),
      networkMode: 'always',
      meta: failedSaveMeta(failedSave),
    });
    void Promise.allSettled([observer.mutate(sent)]);
    observer.reset();
  };
  return { save: mutateAsync, refresh, sayAgain };
};

export const usePutDietary = (clientId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (restrictions: Restriction[]) => api.dietary.put(clientId, restrictions),
    onSuccess: () => invalidateClient(queryClient, clientId),
  });
};

export const usePutDietaryHeld = <Sent extends HeldSent, Answer>(
  clientId: string,
  held: HeldSave<HeldDietaryCalls, Sent, Answer>,
  failedSave: FailedSave,
) => {
  const queryClient = useQueryClient();
  const refresh = () => invalidateClient(queryClient, clientId);
  const calls: HeldDietaryCalls = {
    filed: async () => {
      const { profile } = await api.dietary.get(clientId);
      queryClient.setQueryData(clientDetailQueryOptions(clientId).queryKey, (now) =>
        now === undefined ? now : { ...now, dietaryProfile: profile },
      );
      return profile ?? { version: 0, restrictions: [] };
    },
    preview: (restrictions) => api.dietary.preview(clientId, restrictions),
    save: ({ restrictions, version }) => api.dietary.put(clientId, restrictions, version),
  };
  const { mutateAsync } = useMutation(heldOptions(calls, held, refresh, failedSave));
  return {
    save: mutateAsync,
    heldPlan: async () =>
      (await api.clients.detail(clientId)).plans.find((p) => p.status === 'NEEDS_REVIEW') ?? null,
    refresh,
  };
};

export const useSaveActiveGoal = (clientId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: Parameters<typeof api.goals.saveActive>[1]) =>
      api.goals.saveActive(clientId, input),
    onSuccess: () => invalidateClient(queryClient, clientId),
  });
};

export const useSaveActiveGoalHeld = <Sent extends HeldSent, Answer>(
  clientId: string,
  held: HeldSave<HeldGoalCalls, Sent, Answer>,
  failedSave: FailedSave,
) => {
  const queryClient = useQueryClient();
  const refresh = () => invalidateClient(queryClient, clientId);
  const calls: HeldGoalCalls = {
    filed: async () => {
      const detail = await api.clients.detail(clientId);
      queryClient.setQueryData(qk.clientDetail(clientId), detail);
      return detail;
    },
    save: (input) => api.goals.saveActive(clientId, input),
  };
  const { mutateAsync } = useMutation(heldOptions(calls, held, refresh, failedSave));
  return { save: mutateAsync, refresh };
};

export type BirthDateChange = { picked: string; from: string | null };

export const birthDateSavedFirst = async (clientId: string, { picked, from }: BirthDateChange) => {
  const { client } = await api.clients.detail(clientId);
  const now = ageYearsFromDob(client.dob) === null ? null : client.dob;
  return now === null || now === from ? null : { dob: now, isPicked: now === picked };
};

export const saveBirthDate = async (clientId: string, picked: string) => {
  await api.clients.update(clientId, { dob: picked });
  return { dob: picked, isPicked: true };
};

export const showBirthDate = (queryClient: QueryClient, clientId: string, dob: string) => {
  queryClient.setQueryData(clientDetailQueryOptions(clientId).queryKey, (now) =>
    now === undefined ? now : { ...now, client: { ...now.client, dob } },
  );
  invalidateClient(queryClient, clientId);
};

export type BirthDateSaved = { dob: string; isPicked: boolean };
export type HeldBirthDateCalls = {
  savedFirst: (change: BirthDateChange) => Promise<BirthDateSaved | null>;
  save: (picked: string) => Promise<BirthDateSaved>;
  reread: () => Promise<string | null>;
};

export const useSaveBirthDateHeld = <Sent extends HeldSent>(
  clientId: string,
  held: HeldSave<HeldBirthDateCalls, Sent, BirthDateSaved>,
  failedSave: FailedSave,
) => {
  const queryClient = useQueryClient();
  const refresh = () => invalidateClient(queryClient, clientId);
  const calls: HeldBirthDateCalls = {
    savedFirst: (change) => birthDateSavedFirst(clientId, change),
    save: (picked) => saveBirthDate(clientId, picked),
    reread: async () => {
      try {
        return (await api.clients.detail(clientId)).client.dob;
      } catch (error) {
        console.error('[client.birthDate] check failed', { clientId, error });
        return null;
      } finally {
        refresh();
      }
    },
  };
  const { mutateAsync } = useMutation(heldOptions(calls, held, refresh, failedSave));
  return {
    save: mutateAsync,
    show: (dob: string) => showBirthDate(queryClient, clientId, dob),
    refresh,
  };
};

export const useCompleteCheckIn = (
  clientId: string,
  failedSave?: FailedSave,
  onSaved?: (sent: object) => void,
) => {
  const queryClient = useQueryClient();
  return useMutation({
    ...(failedSave === undefined
      ? {}
      : { networkMode: 'always' as const, meta: failedSaveMeta(failedSave) }),
    mutationFn: (input: Parameters<typeof api.checkIns.complete>[1]) =>
      api.checkIns.complete(clientId, input),
    onSuccess: (_data, sent) => {
      onSaved?.(sent);
      invalidateClient(queryClient, clientId);
    },
    onError: (error, sent) => {
      if (isAlreadySaved(error)) onSaved?.(sent);
      if (lostSaveCause(error) !== null || (error instanceof ApiError && error.status === 409))
        invalidateClient(queryClient, clientId);
    },
  });
};

export const useUpdateCheckIn = (
  clientId: string,
  failedSave?: FailedSave,
  onSaved?: (sent: object) => void,
) => {
  const queryClient = useQueryClient();
  return useMutation({
    ...(failedSave === undefined
      ? {}
      : { networkMode: 'always' as const, meta: failedSaveMeta(failedSave) }),
    mutationFn: ({
      checkInId,
      input,
    }: {
      checkInId: string;
      input: Parameters<typeof api.checkIns.update>[1];
    }) => api.checkIns.update(checkInId, input),
    onSuccess: (_data, vars) => {
      onSaved?.(vars);
      void queryClient.invalidateQueries({ queryKey: qk.checkIn(vars.checkInId) });
      invalidateClient(queryClient, clientId);
    },
    onError: (error, vars) => {
      if (isAlreadySaved(error)) onSaved?.(vars);
    },
  });
};

export const applyAdjustmentOptions = (
  queryClient: QueryClient,
  clientId: string,
  failedSave?: FailedSave,
) => ({
  ...(failedSave === undefined
    ? {}
    : { networkMode: 'always' as const, meta: failedSaveMeta(failedSave) }),
  mutationFn: ({ checkInId, reason }: { checkInId: string; reason?: string }) =>
    api.checkIns.apply(checkInId, reason === undefined ? undefined : { override: { reason } }),
  onSettled: () => invalidateClient(queryClient, clientId),
});

export const useApplyAdjustment = (clientId: string, failedSave?: FailedSave) =>
  useMutation(applyAdjustmentOptions(useQueryClient(), clientId, failedSave));

export const generatePlanOptions = (queryClient: QueryClient, clientId: string) => ({
  mutationFn: (input?: {
    reason?: string;
    mealCount?: 3 | 4 | 5;
    title?: string;
    idempotencyKey?: string;
  }) =>
    api.plans.generate(clientId, {
      ...(input?.reason !== undefined ? { override: { reason: input.reason } } : {}),
      ...(input?.mealCount !== undefined ? { mealCount: input.mealCount } : {}),
      ...(input?.title !== undefined ? { title: input.title } : {}),
      ...(input?.idempotencyKey !== undefined ? { idempotencyKey: input.idempotencyKey } : {}),
    }),
  // Returned, so the mutation stays pending until the client and the new draft have been read again.
  onSuccess: (data: PlanWithItems) => {
    invalidateClient(queryClient, clientId);
    // An empty draft is filled in place, so its cached plan is stale (O17); the key prefix covers its drift and
    // diff, and `invalidateClient` above covers the client detail.
    return queryClient.invalidateQueries({ queryKey: qk.plan(data.plan.id) });
  },
  onError: async (error: Error) => {
    if (!hasFirstTryArrived(error)) return;
    invalidateClient(queryClient, clientId);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: qk.allPlans }),
      queryClient.invalidateQueries(
        { queryKey: qk.clientDetail(clientId) },
        { cancelRefetch: false },
      ),
    ]);
  },
});

export const useGeneratePlan = (clientId: string, failedSave?: FailedSave) =>
  useMutation({
    ...generatePlanOptions(useQueryClient(), clientId),
    ...heardWhenAway(failedSave),
  });

const DRAFT_MOVED = new Set([
  'DRAFT_EXISTS',
  'PLAN_NOT_LIVE',
  'PLAN_CHANGED',
  'NOT_FOUND',
  'FOOD_RULES_CHANGED',
]);

export const startNewDraftOptions = (queryClient: QueryClient, clientId: string) => ({
  mutationFn: ({ planId, reason }: { planId: string; reason: string | undefined }) =>
    api.plans.startNewDraft(planId, reason === undefined ? {} : { override: { reason } }),
  onSuccess: (data: PlanWithItems) => {
    invalidateClient(queryClient, clientId);
    return queryClient.invalidateQueries({ queryKey: qk.plan(data.plan.id) });
  },
  onError: async (error: Error) => {
    const isMoved = error instanceof ApiError && DRAFT_MOVED.has(error.code);
    if (!isMoved && !hasFirstTryArrived(error)) return;
    invalidateClient(queryClient, clientId);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: qk.allPlans }),
      queryClient.invalidateQueries(
        { queryKey: qk.clientDetail(clientId) },
        { cancelRefetch: false },
      ),
    ]);
  },
});

export const useStartNewDraft = (clientId: string, failedSave?: FailedSave) =>
  useMutation({
    ...startNewDraftOptions(useQueryClient(), clientId),
    ...heardWhenAway(failedSave),
  });

const REFUSED_FOOD = new Set(['ALLERGEN_CONFLICT', 'FOOD_RULE_CONFLICT', 'FOOD_RULES_CHANGED']);

const rereadRefusedFood = (queryClient: QueryClient, clientId: string) => (cause: Error) => {
  if (!(cause instanceof ApiError) || !REFUSED_FOOD.has(cause.code)) return;
  void queryClient.invalidateQueries({ queryKey: qk.allPlans });
  invalidateClient(queryClient, clientId);
};

type PlanEdit = {
  planId: string;
  ops: PlanOp[];
  shown?: ShownPortion[];
  idempotencyKey?: string;
};

export const editPlanOptions = (queryClient: QueryClient, clientId: string) => ({
  networkMode: 'always' as const,
  scope: { id: `plan-edits:${clientId}` },
  mutationFn: ({ planId, ops, shown, idempotencyKey }: PlanEdit) =>
    api.plans.patch(planId, ops, shown, idempotencyKey),
  onSuccess: async (data: PlanWithItems) => {
    const planId = data.plan.id;
    await queryClient.cancelQueries({ queryKey: qk.plan(planId), exact: true });
    queryClient.setQueryData(qk.plan(planId), data);
    void queryClient.invalidateQueries({ queryKey: qk.planDrift(planId) });
    void queryClient.invalidateQueries({ queryKey: qk.planDiff(planId) });
    invalidateClient(queryClient, clientId);
  },
  onError: rereadRefusedFood(queryClient, clientId),
});

export const useEditPlan = (clientId: string, failedSave?: FailedSave) => {
  const options = editPlanOptions(useQueryClient(), clientId);
  return useMutation({
    ...options,
    ...heardWhenAway(failedSave),
    onSuccess: (data: PlanWithItems, sent: PlanEdit & { onSaved?: () => void }) => {
      sent.onSaved?.();
      return options.onSuccess(data);
    },
  });
};

export const checkPlanOptions = (queryClient: QueryClient, clientId: string) => ({
  networkMode: 'always' as const,
  mutationFn: ({ planId, ops, shown }: PlanEdit & { shown: ShownPortion[] }) =>
    api.plans.check(planId, ops, shown),
  onError: rereadRefusedFood(queryClient, clientId),
});

export const useCheckPlan = (clientId: string) =>
  useMutation(checkPlanOptions(useQueryClient(), clientId));

export const usePatchPlan = (planId: string, clientId: string) =>
  useMutation({
    ...editPlanOptions(useQueryClient(), clientId),
    mutationFn: (ops: PlanOp[]) => api.plans.patch(planId, ops),
  });

export const usePlanSaving = (clientId: string) =>
  useIsMutating({ predicate: (m) => m.options.scope?.id === `plan-edits:${clientId}` }) > 0;

export const usePublishPlan = (clientId: string, failedSave?: FailedSave) => {
  const queryClient = useQueryClient();
  return useMutation({
    ...heardWhenAway(failedSave),
    networkMode: 'always',
    scope: { id: `plan-edits:${clientId}` },
    mutationFn: ({ planId, ...body }: PublishPlanBody & { planId: string }) =>
      api.plans.publish(planId, body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: qk.allPlans });
      invalidateClient(queryClient, clientId);
    },
  });
};

export const regenerateMealOptions = (queryClient: QueryClient, clientId: string) => ({
  networkMode: 'always' as const,
  scope: { id: `plan-edits:${clientId}` },
  mutationFn: ({
    planId,
    day,
    mealIndex,
    shown,
    reason,
  }: {
    planId: string;
    day: number;
    mealIndex: number;
    shown?: ShownFood[];
    reason?: string;
  }) =>
    api.plans.regenerateMeal(
      planId,
      day,
      mealIndex,
      shown,
      reason === undefined ? undefined : { reason },
    ),
  onSuccess: async (data: PlanWithItems) => {
    const at = data.plan.id;
    await queryClient.cancelQueries({ queryKey: qk.plan(at), exact: true });
    queryClient.setQueryData(qk.plan(at), data);
    void queryClient.invalidateQueries({ queryKey: qk.planDrift(at) });
    void queryClient.invalidateQueries({ queryKey: qk.planDiff(at) });
    invalidateClient(queryClient, clientId);
  },
  onError: rereadRefusedFood(queryClient, clientId),
});

export const useRegenerateMeal = (clientId: string) =>
  useMutation(regenerateMealOptions(useQueryClient(), clientId));

const showPlan =
  (queryClient: QueryClient, clientId: string) =>
  async ({ plan, items, meals }: PlanWithItems) => {
    await queryClient.cancelQueries({ queryKey: qk.plan(plan.id), exact: true });
    queryClient.setQueryData(qk.plan(plan.id), { plan, items, meals });
    invalidateClient(queryClient, clientId);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: qk.planDrift(plan.id) }),
      queryClient.invalidateQueries({ queryKey: qk.planDiff(plan.id) }),
    ]);
  };

export const replaceMealsOptions = (queryClient: QueryClient, clientId: string) => ({
  networkMode: 'always' as const,
  scope: { id: `plan-edits:${clientId}` },
  mutationFn: ({
    planId,
    generationId,
    shown,
    reason,
  }: {
    planId: string;
    generationId: string | null;
    shown: ShownPortion[];
    reason?: string;
  }) =>
    api.plans.replaceMeals(planId, {
      generationId,
      shown,
      ...(reason === undefined ? {} : { override: { reason } }),
    }),
  onSuccess: showPlan(queryClient, clientId),
  onError: rereadRefusedFood(queryClient, clientId),
});

export const useReplaceMeals = (clientId: string, failedSave?: FailedSave) =>
  useMutation({
    ...replaceMealsOptions(useQueryClient(), clientId),
    ...heardWhenAway(failedSave),
  });

type SnackChange = { planId: string; mealCount: 3 | 4 | 5; shown: ShownPortion[] };

export const addSnackOptions = (queryClient: QueryClient, clientId: string) => ({
  networkMode: 'always' as const,
  scope: { id: `plan-edits:${clientId}` },
  mutationFn: ({ planId, reason, ...body }: SnackChange & { reason?: string }) =>
    api.plans.addSnack(planId, {
      ...body,
      ...(reason === undefined ? {} : { override: { reason } }),
    }),
  onSuccess: showPlan(queryClient, clientId),
  onError: rereadRefusedFood(queryClient, clientId),
});

export const useAddSnack = (clientId: string, failedSave?: FailedSave) =>
  useMutation({
    ...addSnackOptions(useQueryClient(), clientId),
    ...heardWhenAway(failedSave),
  });

export const removeSnackOptions = (queryClient: QueryClient, clientId: string) => ({
  networkMode: 'always' as const,
  scope: { id: `plan-edits:${clientId}` },
  mutationFn: ({ planId, ...body }: SnackChange & { mealIndex: number }) =>
    api.plans.removeSnack(planId, body),
  onSuccess: showPlan(queryClient, clientId),
  onError: rereadRefusedFood(queryClient, clientId),
});

export const useRemoveSnack = (clientId: string, failedSave?: FailedSave) =>
  useMutation({
    ...removeSnackOptions(useQueryClient(), clientId),
    ...heardWhenAway(failedSave),
  });

/** Discards a draft (F7.5); it leaves the version list, Today and the roster. */
export const discardPlanOptions = (queryClient: QueryClient, clientId: string) => ({
  networkMode: 'always' as const,
  scope: { id: `plan-edits:${clientId}` },
  mutationFn: (planId: string) => api.plans.discard(planId),
  onSuccess: (_answer: unknown, planId: string) => {
    void queryClient.invalidateQueries({ queryKey: qk.plan(planId) });
    invalidateClient(queryClient, clientId);
  },
});

export const useDiscardPlan = (clientId: string, failedSave?: FailedSave) =>
  useMutation({
    ...discardPlanOptions(useQueryClient(), clientId),
    ...heardWhenAway(failedSave),
  });

export const useDownloadDietPlanPdf = (planId: string, failedSave?: FailedSave) =>
  useMutation({
    ...heardWhenAway(failedSave),
    mutationFn: (onFile?: (file: Blob) => void) => readFile(api.plans.dietPlanPdf(planId), onFile),
  });

const readLivePlanPdf = async (clientId: string, planId: string): Promise<Blob> => {
  const file = await api.plans.dietPlanPdf(planId);
  const { plans } = await api.clients.detail(clientId);
  if (!plans.some((p) => p.id === planId && p.status === 'PUBLISHED'))
    throw new ApiError(409, 'PLAN_CHANGED', 'The client no longer follows this plan');
  return file;
};

export const useDownloadLivePlanPdf = (clientId: string, planId: string, failedSave?: FailedSave) =>
  useMutation({
    ...heardWhenAway(failedSave),
    mutationFn: (onFile?: (file: Blob) => void) =>
      readFile(readLivePlanPdf(clientId, planId), onFile),
  });

export const useMarkAllRead = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: api.notifications.markAllRead,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: qk.notifications });
      void queryClient.invalidateQueries({ queryKey: qk.unread });
      void queryClient.invalidateQueries({ queryKey: qk.pulse() });
    },
  });
};

/**
 * The Inbox's mark read (design.md 7.4, 7.5): one notice by id, or 'all'. The cached list and the pulse's unread
 * count change at once (`markNotices`), so the row, the chip and the dock change together; a failure puts both
 * back (only the notices this call turned), logs, and refetches.
 */
export const useMarkNotices = (failedSave: FailedSave) => {
  const queryClient = useQueryClient();
  type List = { items: Notification[] };
  return useMutation({
    meta: failedSaveMeta(failedSave),
    networkMode: 'always',
    mutationFn: (ids: { id: string } | 'all') =>
      ids === 'all' ? api.notifications.markAllRead() : api.notifications.markRead(ids.id),
    onMutate: async (ids) => {
      await queryClient.cancelQueries({ queryKey: qk.notifications, exact: true });
      const before = {
        list: queryClient.getQueryData<List>(qk.notifications),
        pulse: queryClient.getQueryData<PulseSnapshot>(qk.pulse()),
      };
      const after = markNotices(before.list, before.pulse, ids, new Date().toISOString());
      if (after.list !== undefined) queryClient.setQueryData(qk.notifications, after.list);
      if (after.pulse !== undefined) queryClient.setQueryData(qk.pulse(), after.pulse);
      return before;
    },
    onError: (error, ids, before) => {
      console.warn('[notifications.markRead] failed; restoring the unread look', {
        operation: ids === 'all' ? 'notifications.readAll' : 'notifications.read',
        id: ids === 'all' ? null : ids.id,
        cause: error.message,
      });
      const turned = new Set(
        before?.list?.items.filter((n) => n.readAt === null).map((n) => n.id) ?? [],
      );
      const back = unmarkNotices(
        queryClient.getQueryData<List>(qk.notifications),
        queryClient.getQueryData<PulseSnapshot>(qk.pulse()),
        ids === 'all' ? turned : new Set([ids.id]),
      );
      if (back.list !== undefined) queryClient.setQueryData(qk.notifications, back.list);
      if (back.pulse !== undefined) queryClient.setQueryData(qk.pulse(), back.pulse);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: qk.notifications });
      void queryClient.invalidateQueries({ queryKey: qk.pulse() });
    },
  });
};

export type Mutation<TData, TVars> = UseMutationResult<TData, Error, TVars>;
export type Query<TData> = UseQueryResult<TData>;
