import type { QueryClient } from '@tanstack/react-query';
import { ApiError, uuid, type IntakeDraftInput } from '@gymos/contracts';
import { discardIntakeDraftOptions, saveIntakeDraftOptions } from '../../api';

export type IntakeSaveVars = { input: IntakeDraftInput; signal: AbortSignal };

export type IntakeSavedDraft = {
  id: string | null;
  gone: boolean;
  discarded: boolean;
  unanswered: { input: IntakeDraftInput; idempotencyKey: string } | null;
};

export const intakeSavedDraft = (id: string | null): IntakeSavedDraft => ({
  id,
  gone: false,
  discarded: false,
  unanswered: null,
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

  const requireNotDiscarded = () => {
    if (draft.discarded) throw new Error('Intake draft not sent: the coach discarded it');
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
      requireNotDiscarded();
      if (draft.id !== null) return update(draft.id, vars);
      const { made, isLatest } = await create(vars);
      if (isLatest) return made;
      requireSameCoach();
      requireNotDiscarded();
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
      }
      discard.onSuccess(undefined, { draftId: id });
    },
  };
};
