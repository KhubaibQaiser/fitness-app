import { ApiError } from '@gymos/contracts';

export const isUnanswered = (error: unknown): boolean =>
  !(error instanceof ApiError) || error.status >= 500;
