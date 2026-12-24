import { ApiError, mayStillBeSaved } from '@gymos/contracts';
import { lostSaveCause } from '../../api/lost-save';

export const mayBeSaved = (error: unknown, wasOnline = true): boolean =>
  lostSaveCause(error) !== null && (wasOnline || !(error instanceof TypeError));

export const isRefusal = (error: unknown): boolean =>
  error instanceof ApiError && lostSaveCause(error) === null && !mayStillBeSaved(error.status);
