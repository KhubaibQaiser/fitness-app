import { useCheckIn, useClientDetail } from '@gymos/app/api';
import { ApiError } from '@gymos/contracts';

/**
 * Whether the API says an id in the address names nothing this coach can see (ADR-0028 O365). Unknown and foreign
 * ids both answer 404, so a response never says which. A malformed id fails the route's `z.uuid()` param check, which
 * the API reports as 422 `VALIDATION_FAILED` with the detail `clientId: ...` or `id: ...`; a GET by id has no other
 * input, so only that failure counts. Anything else (a dropped connection, a 5xx, a 403 `COACH_REQUIRED`) is a real
 * failure and stays with the screen's own retry state.
 */
export const isIdGone = (error: unknown): boolean =>
  error instanceof ApiError &&
  (error.status === 404 ||
    (error.status === 422 &&
      error.code === 'VALIDATION_FAILED' &&
      /^(clientId|id): /.test(error.detail ?? '')));

/** The screens' own reads (same keys, so no extra request): the client, and the saved check-in when there is one. */
export const useClientGone = (clientId: string, checkInId: string | null = null): boolean => {
  const client = useClientDetail(clientId);
  const checkIn = useCheckIn(checkInId);
  return isIdGone(client.error) || isIdGone(checkIn.error);
};
