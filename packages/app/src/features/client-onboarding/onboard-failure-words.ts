import { ApiError } from '@gymos/contracts';

export const onboardFailureWords = (error: Error): string =>
  error instanceof ApiError && error.errors !== undefined && error.detail !== undefined
    ? error.detail
    : error.message;
