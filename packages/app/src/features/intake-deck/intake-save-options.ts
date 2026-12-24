import type { QueryClient } from '@tanstack/react-query';
import { ApiError, uuid, type IntakeDraftInput } from '@gymos/contracts';
import { saveIntakeDraftOptions } from '../../api';

export type IntakeSavedDraft = {
  id: string | null;
  gone: boolean;
  unanswered: { input: IntakeDraftInput; idempotencyKey: string } | null;
};

export const intakeSavedDraft = (id: string | null): IntakeSavedDraft => ({
  id,
  gone: false,
  unanswered: null,
});

const isDraftMissing = (error: unknown): boolean =>
  error instanceof ApiError && error.status === 404 && error.code === 'NOT_FOUND';

export const isDraftGone = (error: unknown): boolean =>
  isDraftMissing(error) || (error instanceof ApiError && error.code === 'VALIDATION_FAILED');

const wasAnswered = (error: unknown): boolean => error instanceof ApiError && error.status < 500;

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

  const create = async (latest: IntakeDraftInput) => {
    draft.unanswered ??= { input: latest, idempotencyKey: uuid() };
    const { input, idempotencyKey } = draft.unanswered;
    try {
      const made = await shared.mutationFn({ ...input, idempotencyKey });
      draft.id = made.id;
      draft.unanswered = null;
      return { made, isLatest: JSON.stringify(input) === JSON.stringify(latest) };
    } catch (error) {
      if (wasAnswered(error)) draft.unanswered = null;
      throw error;
    }
  };

  const update = async (draftId: string, input: IntakeDraftInput) => {
    try {
      return await shared.mutationFn({ ...input, draftId });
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
    mutationFn: async (input: IntakeDraftInput) => {
      requireSameCoach();
      if (draft.gone) throw new Error('Intake draft not sent: the draft is gone');
      if (draft.id !== null) return update(draft.id, input);
      const { made, isLatest } = await create(input);
      if (isLatest) return made;
      requireSameCoach();
      return update(made.id, input);
    },
  };
};
