import type { QueryClient } from '@tanstack/react-query';
import {
  ApiError,
  uuid,
  type IntakeDraft,
  type IntakeDraftInput,
  type OnboardClientInput,
} from '@gymos/contracts';
import { discardIntakeDraftOptions, onboardClientOptions, saveIntakeDraftOptions } from '../../api';

export type IntakeCreated = { clientId: string };

export type IntakeCreateRequest = {
  answers: IntakeDraftInput;
  signal: AbortSignal;
  isSaved: boolean;
  inputFor: (draftId: string, signedAt: string) => OnboardClientInput;
  done: (result: IntakeCreated | Error, isOnScreen: boolean) => void;
};

export type IntakeSaveVars = { input: IntakeDraftInput; signal: AbortSignal };

export type IntakeSavedDraft = {
  id: string | null;
  gone: boolean;
  discarded: boolean;
  unanswered: { input: IntakeDraftInput; idempotencyKey: string } | null;
  creating: IntakeCreateRequest | null;
  created: boolean;
  attempt: { input: OnboardClientInput; idempotencyKey: string } | null;
};

export const intakeSavedDraft = (id: string | null): IntakeSavedDraft => ({
  id,
  gone: false,
  discarded: false,
  unanswered: null,
  creating: null,
  created: false,
  attempt: null,
});

const isDraftMissing = (error: unknown): boolean =>
  error instanceof ApiError && error.status === 404 && error.code === 'NOT_FOUND';

/** The draft is not there: discarded, past its 30 days, another coach's, or an address that names none. */
export const isDraftGone = (error: unknown): boolean =>
  isDraftMissing(error) || (error instanceof ApiError && error.code === 'VALIDATION_FAILED');

const wasAnswered = (error: unknown): boolean => error instanceof ApiError && error.status < 500;

/**
 * The intake's autosave over the shared draft mutation. One `scope` puts the saves in a queue, so they never
 * overlap or land out of order (TanStack Query 5, "Mutation Scopes"); each reads the draft's id when it runs, so a
 * save made during the create updates the draft it made. `networkMode: 'always'`: offline it fails at once, with a
 * Retry on screen, instead of waiting unseen for a connection ("Network Mode").
 */
export const intakeSaveOptions = (
  queryClient: QueryClient,
  draft: IntakeSavedDraft,
  scope: string,
  isSameCoach: () => boolean,
) => {
  const shared = saveIntakeDraftOptions(queryClient);

  const requireSameCoach = () => {
    if (!isSameCoach()) throw new Error('Intake draft not sent: the signed-in coach changed');
  };

  const requireOpen = () => {
    if (draft.discarded) throw new Error('Intake draft not sent: the coach discarded it');
    if (draft.created) throw new Error('Intake draft not sent: its client is created');
  };

  const create = async ({ input: latest, signal }: IntakeSaveVars) => {
    draft.unanswered ??= { input: latest, idempotencyKey: uuid() };
    const { input, idempotencyKey } = draft.unanswered;
    try {
      const made = await shared.mutationFn({ ...input, idempotencyKey, signal });
      draft.id = made.id;
      draft.unanswered = null;
      return { made, isLatest: JSON.stringify(input) === JSON.stringify(latest) };
    } catch (error) {
      if (wasAnswered(error)) draft.unanswered = null;
      throw error;
    }
  };

  const update = async (draftId: string, { input, signal }: IntakeSaveVars) => {
    try {
      return await shared.mutationFn({ ...input, draftId, signal });
    } catch (error) {
      if (isDraftMissing(error)) draft.gone = true;
      throw error;
    }
  };

  return {
    ...shared,
    mutationKey: ['intake-draft-save', scope],
    scope: { id: scope },
    networkMode: 'always' as const,
    mutationFn: async (vars: IntakeSaveVars) => {
      requireSameCoach();
      if (draft.gone) throw new Error('Intake draft not sent: the draft is gone');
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
  const { mutationFn: save } = saveIntakeDraftOptions(queryClient);

  const storedId = async (signal: AbortSignal) => {
    if (draft.id !== null || draft.unanswered === null) return draft.id;
    const { input, idempotencyKey } = draft.unanswered;
    const made = await save({ ...input, idempotencyKey, signal });
    draft.id = made.id;
    draft.unanswered = null;
    return made.id;
  };

  return {
    mutationKey: ['intake-draft-discard', scope],
    scope: { id: scope },
    networkMode: 'always' as const,
    mutationFn: async ({ signal }: { signal: AbortSignal }) => {
      if (!isSameCoach()) throw new Error('Intake draft not discarded: the coach changed');
      if (draft.gone) return;
      const id = await storedId(signal);
      if (id === null) return;
      try {
        await discard.mutationFn({ draftId: id, signal });
      } catch (error) {
        if (!isDraftMissing(error)) throw error;
        if (draft.attempt !== null) {
          draft.gone = true;
          throw error;
        }
      }
      discard.onSuccess(undefined, { draftId: id });
    },
  };
};

const NOT_HANDLED = [401, 408, 429];

const wasRefused = (error: unknown): boolean =>
  error instanceof ApiError && error.status < 500 && !NOT_HANDLED.includes(error.status);

const KEY_LIFE_MS = 23 * 60 * 60 * 1000;

export const intakeCreateOptions = (
  queryClient: QueryClient,
  draft: IntakeSavedDraft,
  scope: string,
  isSameCoach: () => boolean,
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

  return {
    mutationKey: ['intake-create', scope],
    scope: { id: scope },
    networkMode: 'always' as const,
    gcTime: 0,
    mutationFn: async (): Promise<IntakeCreated> => {
      const request = draft.creating;
      if (request === null) throw new Error('Intake create: nothing to create');
      if (!isSameCoach()) throw new Error('Intake create: the signed-in coach changed');
      if (!isAskedAgain(request)) {
        const saved = await save.mutationFn({
          input: request.answers,
          signal: request.signal,
        });
        onDraftSaved(saved, request.answers);
        const input = request.inputFor(saved.id, new Date().toISOString());
        draft.attempt = { input, idempotencyKey: uuid() };
      }
      request.isSaved = true;
      if (draft.attempt === null) throw new Error('Intake create: no attempt to send');
      const { input, idempotencyKey } = draft.attempt;
      try {
        const made = await onboard.mutationFn({ ...input, idempotencyKey });
        draft.created = true;
        draft.attempt = null;
        if (isSameCoach()) onboard.onSuccess(made, input);
        return { clientId: made.client.id };
      } catch (error) {
        if (wasRefused(error)) draft.attempt = null;
        throw error;
      }
    },
  };
};
