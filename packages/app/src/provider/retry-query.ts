import { ApiError, isTimeout } from '@gymos/contracts';

/**
 * Whether a failed query read is tried again. Never for gate/authz failures (redirect handles those) nor for a
 * request the API rejected as invalid (422, e.g. a malformed id): the same request gets the same answer (ADR-0028
 * O365), nor for one that ran out of time (O548) or that the database stopped (O597). Anything else, a network
 * error or a 5xx, is tried twice more.
 */
export const shouldRetryQuery = (failureCount: number, error: unknown): boolean => {
  if (isTimeout(error)) return false;
  if (error instanceof ApiError && error.code === 'DATABASE_TIMEOUT') return false;
  const status = (error as { status?: number }).status;
  if (status === 401 || status === 403 || status === 404 || status === 422) return false;
  return failureCount < 2;
};
