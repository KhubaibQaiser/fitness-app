import { lostSaveCause } from '../../api/lost-save';

export const mayBeSaved = (error: unknown, wasOnline = true): boolean =>
  lostSaveCause(error) !== null && (wasOnline || !(error instanceof TypeError));
