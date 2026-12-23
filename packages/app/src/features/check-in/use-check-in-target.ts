'use client';

import { useState } from 'react';
import { ApiError, type CheckIn } from '@gymos/contracts';
import { useClientCheckIns } from '../../api';
import { checkInAround } from '../check-in-deck/check-in-context';

export const useCheckInTarget = (clientId: string, typed: boolean) => {
  const list = useClientCheckIns(clientId);
  const [held, setHeld] = useState<CheckIn | null>(null);
  const items = list.data?.items ?? [];
  const newest = checkInAround(items, null).due;
  if (typed && held === null && newest !== null) setHeld(newest);
  if (!typed && held !== null) setHeld(null);
  return {
    ready: !list.isPending,
    due: held ?? newest,
    items:
      held === null
        ? items
        : [...items.filter((c) => c.id !== held.id && c.status !== 'DUE'), held],
    refused: (error: unknown) => {
      if (!(error instanceof ApiError) || (error.status !== 404 && error.status !== 422)) return;
      void list.refetch().then(() => setHeld(null));
    },
  };
};
