import type { UseQueryResult } from '@tanstack/react-query';
import { isRefusal, isRefused } from './refused-reads';

type Read = Pick<UseQueryResult, 'data' | 'error' | 'isError'>;

export const useReadsFailed = (...reads: readonly Read[]): boolean =>
  reads.some(
    ({ data, error, isError }) =>
      isRefusal(error) || isRefused(data) || (isError && data === undefined),
  );
