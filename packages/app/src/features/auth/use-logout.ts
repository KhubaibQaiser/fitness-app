'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, type Me } from '@gymos/contracts';
import { qk } from '../../api/query-keys';
import { clearAccountStorage } from '../shell/account-storage';
import { setSessionPresence } from '../shell/session-presence';
import { useAfterSessionChange } from '../shell/use-after-session-change';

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

  const run = async (action: () => Promise<void>): Promise<void> => {
    if (isPending) return;
    setIsPending(true);
    setError(null);
    // Read before signing out: this device forgets the account's recent clients and inbox baseline.
    const userId = queryClient.getQueryData<Me>(qk.me)?.userId;
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e : new Error('Sign out failed'));
    } finally {
      if (userId !== undefined) clearAccountStorage(userId);
      setSessionPresence(false);
      // Also when the sign-out call failed: the cookies must not survive it.
      afterSessionChange('/signed-out');
      setIsPending(false);
    }
  };

  return {
    logout: () => run(() => api.logout()),
    logoutAll: () => run(() => api.logoutAll()),
    isPending,
    error,
  };
};
