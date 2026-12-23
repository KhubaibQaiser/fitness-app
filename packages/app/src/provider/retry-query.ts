/**
 * Whether a failed query read is tried again. Never for gate/authz failures (redirect handles those) nor for a
 * request the API rejected as invalid (422, e.g. a malformed id): the same request gets the same answer (ADR-0028
 * O365), nor after a time limit the request set itself (O477). Anything else, a network error or a 5xx, is tried
 * twice more.
 */
export const shouldRetryQuery = (failureCount: number, error: unknown): boolean => {
  if (
    typeof error === 'object' &&
    error !== null &&
    'name' in error &&
    error.name === 'TimeoutError'
  )
    return false;
  const status = (error as { status?: number }).status;
  if (status === 401 || status === 403 || status === 404 || status === 422) return false;
  return failureCount < 2;
};
