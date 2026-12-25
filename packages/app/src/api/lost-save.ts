import { ApiError, isUnanswered } from '@gymos/contracts';

export const DRAFT_MAY_BE_READY =
  'A new draft may be ready. Look at the plan before you try again.';

export class NotSentError extends Error {
  constructor(
    message: string,
    readonly isStillWanted: boolean,
  ) {
    super(message);
    this.name = 'NotSentError';
  }
}

export const isAlreadySaved = (error: unknown): boolean =>
  error instanceof ApiError && error.code === 'ALREADY_SAVED';

const isKeyUsed = (error: unknown): boolean =>
  error instanceof ApiError && error.code === 'IDEMPOTENCY_CONFLICT';

export const hasFirstTryArrived = (error: unknown): boolean =>
  isAlreadySaved(error) || isKeyUsed(error);

export const lostSaveCause = (error: unknown): string | null => {
  if (error instanceof NotSentError) return null;
  if (isUnanswered(error)) return "The server didn't answer.";
  return (error instanceof ApiError && error.status >= 500) || hasFirstTryArrived(error)
    ? 'Something went wrong on the server.'
    : null;
};
