import { notFound } from 'next/navigation';
import { useClientDetail } from '@gymos/app/api';
import { ApiError } from '@gymos/contracts';

/**
 * ADR-0028 O365: the API answers 404 for a client that is unknown and for one that belongs to another coach, so a
 * response never says which. That is the one error that means "no such client here"; every other (a dropped
 * connection, a 5xx, a 403 for a missing coach account) stays with the screen's own retry state. The read is the
 * screens' own (same key), so this adds no request. Throwing in render is how Next reaches its not-found boundary
 * (`not-found.md`), which draws the coach 404 and, after streaming has started, keeps the response at 200.
 */
export const useClientGuard = (clientId: string): void => {
  const { error } = useClientDetail(clientId);
  if (error instanceof ApiError && error.status === 404) notFound();
};
