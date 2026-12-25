'use client';

import type { UseQueryResult } from '@tanstack/react-query';
import { useState } from 'react';
import { ApiError } from '@gymos/contracts';

type Read = Pick<UseQueryResult, 'data' | 'dataUpdatedAt' | 'error' | 'isError'>;

const isRefused = (error: unknown) =>
  error instanceof ApiError && [401, 403, 404].includes(error.status);

export const useReadsFailed = (...reads: readonly Read[]): boolean => {
  const [refused, setRefused] = useState<readonly (number | undefined)[]>([]);
  const now = reads.map((read, i) => (isRefused(read.error) ? read.dataUpdatedAt : refused[i]));
  if (now.some((at, i) => at !== refused[i])) setRefused(now);
  return reads.some(
    (read, i) => read.isError && (read.data === undefined || read.dataUpdatedAt === now[i]),
  );
};
