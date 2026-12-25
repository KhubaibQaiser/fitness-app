import type { QueryClient } from '@tanstack/react-query';
import {
  ApiError,
  uuid,
  type IntakeDraft,
  type IntakeDraftInput,
  type OnboardClientInput,
} from '@gymos/contracts';
import {
  discardIntakeDraftOptions,
  findDraftClient,
  findSavedDraft,
  intakeDraftTimeout,
  onboardClientOptions,
  saveIntakeDraftOptions,
} from '../../api';
import { isAlreadySaved, lostSaveCause, NotSentError } from '../../api/lost-save';
import type { KeptPlace } from '../shell/kept-values';
import { mayBeSaved } from '../task-form/task-form-unanswered';
import { refusedFields, type IntakeUnsure } from './intake-create';
import { intakeFirstSends, type IntakeFirstSend } from './intake-failed-saves';

export type IntakeCreated = { clientId: string };

export type IntakeFound = { clientId: string; name: string; isOwn: boolean };

export type IntakeCreateOutcome = {
  isOnScreen: boolean;
  unsure: IntakeUnsure | null;
  isUnanswered: boolean;
};

export type IntakeCreateRequest = {
  answers: IntakeDraftInput;
  signal: AbortSignal;
  inputFor: (draftId: string, signedAt: string) => OnboardClientInput;
  done: (result: IntakeCreated | Error, outcome: IntakeCreateOutcome) => void;
};

export type IntakeSaveVars = {
  input: IntakeDraftInput;
  signal: AbortSignal;
  at?: KeptPlace | undefined;
};

export type IntakeSavedDraft = {
  id: string | null;
  gone: boolean;
  discarded: boolean;
  unanswered: IntakeFirstSend | null;
  recalled: IntakeFirstSend | null;
  creating: IntakeCreateRequest | null;
  isUnanswered: boolean;
  created: boolean;
  attempt: {
    input: OnboardClientInput;
    idempotencyKey: string;
    answers: IntakeDraftInput;
    lostCause: string | null;
  } | null;
  found: IntakeFound | null;
};

export const intakeSavedDraft = (id: string | null): IntakeSavedDraft => ({
  id,
  gone: false,
  discarded: false,
  unanswered: null,
  recalled: null,
  creating: null,
  isUnanswered: false,
  created: false,
  attempt: null,
  found: null,
});

const nameOf = (input: IntakeDraftInput): string =>
  (input.data.client?.name ?? '').trim().toLocaleLowerCase();

export const takeRecalled = (draft: IntakeSavedDraft, shown: IntakeDraftInput): void => {
  const { recalled } = draft;
  if (recalled === null) return;
  draft.recalled = null;
  const [was, is] = [nameOf(recalled.input), nameOf(shown)];
  const isSameClient = was === is || was.startsWith(`${is} `) || is.startsWith(`${was} `);
  if (was !== '' && is !== '' && isSameClient) draft.unanswered ??= recalled;
};

const isDraftMissing = (error: unknown): boolean =>
  error instanceof ApiError && error.status === 404 && error.code === 'NOT_FOUND';

export const isDraftGone = (error: unknown): boolean =>
  isDraftMissing(error) || (error instanceof ApiError && error.code === 'VALIDATION_FAILED');

const endDraft = async (draft: IntakeSavedDraft, signal: AbortSignal) => {
  if (draft.id === null) throw new Error('Intake draft: a draft with no id cannot be gone');
  const client = await findDraftClient(draft.id, signal);
  if (client !== null) {
    const isOwn = client.signedAt === draft.attempt?.input.client.intake.signedAt;
    draft.found = { clientId: client.id, name: client.name, isOwn };
  }
  draft.gone = true;
};

const NOT_HANDLED = [401, 408, 429];

const wasRefused = (error: unknown): boolean =>
  error instanceof ApiError && error.status < 500 && !NOT_HANDLED.includes(error.status);

const sendCreate = async (
  queryClient: QueryClient,
  { input, idempotencyKey }: { input: IntakeDraftInput; idempotencyKey: string },
  signal: AbortSignal,
): Promise<IntakeDraft> => {
  try {
    const { mutationFn } = saveIntakeDraftOptions(queryClient);
    return await mutationFn({ ...input, idempotencyKey, signal });
  } catch (error) {
    const saved = isAlreadySaved(error) ? await findSavedDraft(input, signal) : null;
    if (saved === null) throw error;
    return saved;
  }
};

export const intakeSaveOptions = (
  queryClient: QueryClient,
  draft: IntakeSavedDraft,
  scope: string,
  isSameCoach: () => boolean,
) => {
  const shared = saveIntakeDraftOptions(queryClient);

  const notWanted = (why: string) => new NotSentError(`Intake draft not sent: ${why}`, false);

  const requireSameCoach = () => {
    if (!isSameCoach()) throw notWanted('the signed-in coach changed');
  };

  const requireOpen = () => {
    if (draft.discarded) throw notWanted('the coach discarded it');
    if (draft.created) throw notWanted('its client is created');
  };

  const create = async ({ input: latest, signal, at }: IntakeSaveVars) => {
    draft.unanswered ??= { input: latest, idempotencyKey: uuid(), draftId: null };
    const first = draft.unanswered;
    if (at !== undefined) intakeFirstSends.keep(at, first);
    const { input } = first;
    try {
      const made = await sendCreate(queryClient, first, signal);
      first.draftId = made.id;
      draft.id = made.id;
      draft.unanswered = null;
      return { made, isLatest: JSON.stringify(input) === JSON.stringify(latest) };
    } catch (error) {
      if (wasRefused(error)) {
        if (at !== undefined) intakeFirstSends.forget(at, first);
        draft.unanswered = null;
      }
      throw error;
    }
  };

  const update = async (draftId: string, { input, signal }: IntakeSaveVars) => {
    try {
      return await shared.mutationFn({ ...input, draftId, signal });
    } catch (error) {
      if (!isDraftMissing(error)) throw error;
      await endDraft(draft, signal);
      throw notWanted('the draft is gone');
    }
  };

  return {
    ...shared,
    mutationKey: ['intake-draft-save', scope],
    scope: { id: scope },
    networkMode: 'always' as const,
    mutationFn: async (vars: IntakeSaveVars) => {
      requireSameCoach();
      if (draft.gone) throw notWanted('the draft is gone');
      requireOpen();
      if (draft.id !== null) return update(draft.id, vars);
      const { made, isLatest } = await create(vars);
      if (isLatest) return made;
      requireSameCoach();
      requireOpen();
      return update(made.id, vars);
    },
  };
};

export const intakeDiscardOptions = (
  queryClient: QueryClient,
  draft: IntakeSavedDraft,
  scope: string,
  isSameCoach: () => boolean,
) => {
  const discard = discardIntakeDraftOptions(queryClient);

  const storedId = async (signal: AbortSignal) => {
    if (draft.id !== null || draft.unanswered === null) return draft.id;
    try {
      draft.unanswered.draftId = (await sendCreate(queryClient, draft.unanswered, signal)).id;
      draft.id = draft.unanswered.draftId;
    } catch (error) {
      if (!isAlreadySaved(error)) throw error;
    }
    draft.unanswered = null;
    return draft.id;
  };

  return {
    mutationKey: ['intake-draft-discard', scope],
    scope: { id: scope },
    networkMode: 'always' as const,
    mutationFn: async ({ signal }: { signal: AbortSignal }) => {
      if (!isSameCoach())
        throw new NotSentError('Intake draft not discarded: the coach changed', false);
      if (draft.gone) return;
      const id = await storedId(signal);
      if (id === null) return;
      try {
        await discard.mutationFn({ draftId: id, signal });
      } catch (error) {
        if (!isDraftMissing(error)) throw error;
        await endDraft(draft, signal);
        if (draft.found !== null || draft.attempt !== null)
          throw new NotSentError('Intake draft not discarded: it is gone', false);
      }
      discard.onSuccess(undefined, { draftId: id });
    },
  };
};

const NO_ANSWER = "The server didn't answer.";

const KEY_LIFE_MS = 23 * 60 * 60 * 1000;

export const intakeCreateOptions = (
  queryClient: QueryClient,
  draft: IntakeSavedDraft,
  scope: string,
  isSameCoach: () => boolean,
  isAway: () => boolean,
  onDraftSaved: (made: IntakeDraft, answers: IntakeDraftInput) => void,
) => {
  const save = intakeSaveOptions(queryClient, draft, scope, isSameCoach);
  const onboard = onboardClientOptions(queryClient);

  const isAskedAgain = ({ inputFor }: IntakeCreateRequest) => {
    if (draft.attempt === null) return false;
    const { input } = draft.attempt;
    const { signedAt } = input.client.intake;
    if (Date.now() - Date.parse(signedAt) > KEY_LIFE_MS) return false;
    return JSON.stringify(inputFor(input.draftId ?? '', signedAt)) === JSON.stringify(input);
  };

  const saveDraft = async (answers: IntakeDraftInput, signal: AbortSignal) => {
    const saved = await save.mutationFn({ input: answers, signal });
    onDraftSaved(saved, answers);
    return saved.id;
  };

  const send = async (request: IntakeCreateRequest): Promise<IntakeCreated> => {
    if (!isAskedAgain(request)) {
      const draftId = await saveDraft(request.answers, request.signal);
      const input = request.inputFor(draftId, new Date().toISOString());
      draft.attempt = {
        input,
        idempotencyKey: uuid(),
        answers: request.answers,
        lostCause: null,
      };
    }
    const { attempt } = draft;
    if (attempt === null) throw new Error('Intake create: no attempt to send');
    const { input, idempotencyKey } = attempt;
    try {
      const made = await onboard.mutationFn({
        ...input,
        idempotencyKey,
        signal: intakeDraftTimeout(),
      });
      draft.created = true;
      draft.attempt = null;
      if (isSameCoach()) onboard.onSuccess(made, input);
      return { clientId: made.client.id };
    } catch (error) {
      const isTimedOut = error instanceof ApiError && error.status === 408;
      const cause = isTimedOut ? NO_ANSWER : lostSaveCause(error);
      if (cause !== null) attempt.lostCause = cause;
      if (wasRefused(error)) attempt.idempotencyKey = uuid();
      const isDraftUsed = error instanceof ApiError && error.code === 'DRAFT_GONE';
      if (isDraftUsed || isAlreadySaved(error)) await endDraft(draft, intakeDraftTimeout());
      else if (attempt.lostCause === null && wasRefused(error)) draft.attempt = null;
      throw error;
    }
  };

  const isStillUnanswered = (answers: IntakeDraftInput) =>
    saveDraft(answers, intakeDraftTimeout()).then(
      () => false,
      () => !draft.gone,
    );

  return {
    mutationKey: ['intake-create', scope],
    scope: { id: scope },
    networkMode: 'always' as const,
    gcTime: 0,
    mutationFn: async (): Promise<IntakeCreated> => {
      const request = draft.creating;
      if (request === null) throw new Error('Intake create: nothing to create');
      if (!isSameCoach())
        throw new NotSentError('Intake create: the signed-in coach changed', false);
      draft.isUnanswered = false;
      try {
        return await send(request);
      } catch (error) {
        if (!isAway()) throw error;
        const { attempt } = draft;
        if (attempt !== null && !draft.gone) {
          draft.isUnanswered = await isStillUnanswered(request.answers);
          if (!draft.isUnanswered) attempt.lostCause = null;
        }
        if (draft.gone) throw new NotSentError('Intake create: the draft is gone', false);
        if (!draft.isUnanswered && mayBeSaved(error))
          throw new NotSentError('Intake create: the client was not created', true);
        const isRefusedField = refusedFields(error, null) !== null;
        if (draft.isUnanswered && !mayBeSaved(error) && !isRefusedField)
          throw new Error('Intake create: an earlier try had no answer', { cause: error });
        throw error;
      }
    },
  };
};
