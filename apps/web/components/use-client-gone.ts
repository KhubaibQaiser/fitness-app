import { useCheckIn, useClientDetail } from '@gymos/app/api';
import { ApiError } from '@gymos/contracts';

/**
 * Whether the API says the id a read was made with names nothing this coach can see (ADR-0028 O365). Unknown and
 * foreign ids both answer 404, so a response never says which. A malformed id fails the route's `z.uuid()` param
 * check, which the API answers as 422 `VALIDATION_FAILED` with an `errors` member naming the failing field by JSON
 * pointer (RFC 9457 section 3): `pointer` is `#/clientId` or `#/id`. It counts when that pointer is among the
 * failures, even beside others: the id can never be valid, so retrying cannot help. The `detail` text is for people
 * and is never matched. Anything else (a dropped connection, a 5xx, a 403 `COACH_REQUIRED`, a 422 on other fields)
 * is a real failure and stays with the screen's own retry state.
 */
const idGone = (error: unknown, pointer: '#/clientId' | '#/id'): boolean =>
  error instanceof ApiError &&
  (error.status === 404 ||
    (error.status === 422 &&
      error.code === 'VALIDATION_FAILED' &&
      (error.errors ?? []).some((e) => e.pointer === pointer)));

/** The screens' own reads (same keys, so no extra request): the client, and the saved check-in when there is one. */
export const useClientGone = (
  clientId: string | null,
  checkInId: string | null = null,
): boolean => {
  const client = useClientDetail(clientId);
  const checkIn = useCheckIn(checkInId);
  return idGone(client.error, '#/clientId') || idGone(checkIn.error, '#/id');
};
