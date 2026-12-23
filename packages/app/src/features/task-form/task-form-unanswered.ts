import { ApiError } from '@gymos/contracts';

export const isUnanswered = (error: unknown, wasOnline = true): boolean =>
  error instanceof ApiError ? error.status >= 500 : wasOnline || !(error instanceof TypeError);
