import type { QueryClient } from '@tanstack/react-query';
import { ApiError, type IntakeDraftInput } from '@gymos/contracts';
import { saveIntakeDraftOptions } from '../../api';

/** The draft is not there: discarded, past its 30 days, another coach's, or an address that names none. */
export const isDraftGone = (error: unknown): boolean =>
  error instanceof ApiError && (error.status === 404 || error.code === 'VALIDATION_FAILED');

/**
 * The intake's autosave over the shared draft mutation. One `scope` puts the saves in a queue, so they never
 * overlap or land out of order (TanStack Query 5, "Mutation Scopes"); each reads the draft's id when it runs, so a
 * save made during the create updates the draft it made. `networkMode: 'always'`: offline it fails at once, with a
 * Retry on screen, instead of waiting unseen for a connection ("Network Mode").
 */
export const intakeSaveOptions = (
  queryClient: QueryClient,
  draftId: { current: string | null },
  scope: string,
) => {
  const shared = saveIntakeDraftOptions(queryClient);
  return {
    ...shared,
    scope: { id: scope },
    networkMode: 'always' as const,
    mutationFn: async (input: IntakeDraftInput) => {
      const id = draftId.current;
      try {
        const draft = await shared.mutationFn(id === null ? input : { ...input, draftId: id });
        draftId.current = draft.id;
        return draft;
      } catch (error) {
        // Gone while on screen: what was typed is still here, so the next save makes a new draft of it.
        if (error instanceof ApiError && error.status === 404) draftId.current = null;
        throw error;
      }
    },
  };
};
