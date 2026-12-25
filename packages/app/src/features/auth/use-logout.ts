'use client';

import { useState } from 'react';
import { api } from '@gymos/contracts';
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
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const run = async (action: () => Promise<void>, everywhere: boolean): Promise<void> => {
    if (isPending) return;
    setIsPending(true);
    setError(null);
    try {
      setError(await signOut(action, everywhere, deviceSignOutDeps(afterSessionChange)));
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
