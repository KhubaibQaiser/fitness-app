import { ApiError, isUnanswered } from '@gymos/contracts';

export const lostSaveCause = (error: unknown): string | null => {
  if (isUnanswered(error)) return "The server didn't answer.";
  return error instanceof ApiError && error.status >= 500
    ? 'Something went wrong on the server.'
    : null;
};
