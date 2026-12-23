'use client';

import { useRef } from 'react';
import { ApiError } from '@gymos/contracts';
import { useClientCheckIns } from '../../api';
import { checkInAround } from '../check-in-deck/check-in-context';

export const useCheckInTarget = (clientId: string) => {
  const list = useClientCheckIns(clientId);
  const tried = useRef<string | undefined>(undefined);
  return {
    ready: !list.isPending,
    take: () => (tried.current ??= checkInAround(list.data?.items ?? [], null).due?.id),
    refused: (error: unknown) => {
      if (!(error instanceof ApiError) || (error.status !== 404 && error.status !== 422)) return;
      tried.current = undefined;
      void list.refetch();
    },
  };
};
