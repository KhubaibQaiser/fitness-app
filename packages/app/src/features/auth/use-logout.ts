'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, type Me } from '@gymos/contracts';
import { qk } from '../../api/query-keys';
import { useAfterSessionChange } from '../shell/use-after-session-change';
import { signOut } from './sign-out';
import { deviceSignOutDeps } from './sign-out-deps';

type UseLogoutResult = {
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  isPending: boolean;
  error: Error | null;
};

export const useLogout = (): UseLogoutResult => {
  const afterSessionChange = useAfterSessionChange();
  const queryClient = useQueryClient();
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const run = async (action: () => Promise<void>, everywhere: boolean): Promise<void> => {
    if (isPending) return;
    setIsPending(true);
    setError(null);
    // Read before signing out: this device forgets the account's recent clients and inbox baseline.
    const userId = queryClient.getQueryData<Me>(qk.me)?.userId;
    try {
      setError(await signOut(action, everywhere, deviceSignOutDeps(userId, afterSessionChange)));
    } finally {
      setIsPending(false);
    }
  };

  return {
    logout: () => run(() => api.logout(), false),
    logoutAll: () => run(() => api.logoutAll(), true),
    isPending,
    error,
  };
};
