import { ApiError, mayStillBeSaved } from '@gymos/contracts';
import { lostSaveCause, NotSentError } from '../../api/lost-save';

export const mayBeSaved = (error: unknown, wasOnline = true): boolean =>
  lostSaveCause(error) !== null && (wasOnline || !(error instanceof TypeError));

export const isRefusal = (error: unknown): boolean =>
  error instanceof NotSentError ||
  (error instanceof ApiError && lostSaveCause(error) === null && !mayStillBeSaved(error.status));
