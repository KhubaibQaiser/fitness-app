'use client';

import { onlineManager, useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@gymos/contracts';
import { failedSaveMeta, type FailedSave } from '../../api/failed-save';
import { useAfterSessionChange } from '../shell/use-after-session-change';
import { mayBeSaved } from '../task-form/task-form-unanswered';
import { signOut } from './sign-out';
import { deviceSignOutDeps } from './sign-out-deps';

type UseLogoutResult = {
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  isPending: boolean;
  error: Error | null;
  everywhereFailure: { isUnsure: boolean } | null;
};

export const useLogout = (everywhereFailed?: FailedSave): UseLogoutResult => {
  const afterSessionChange = useAfterSessionChange();
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [everywhereFailure, setEverywhereFailure] =
    useState<UseLogoutResult['everywhereFailure']>(null);

  const { mutateAsync: signOutEverywhere } = useMutation({
    mutationFn: async () => {
      const failed = await signOut(
        () => api.logoutAll(),
        true,
        deviceSignOutDeps(afterSessionChange),
      );
      if (failed !== null) throw failed;
    },
    ...(everywhereFailed === undefined ? {} : { meta: failedSaveMeta(everywhereFailed) }),
    networkMode: 'always',
  });

  const run = async (sendOut: () => Promise<Error | null>): Promise<void> => {
    if (isPending) return;
    setIsPending(true);
    setError(null);
    setEverywhereFailure(null);
    try {
      setError(await sendOut());
    } finally {
      setIsPending(false);
    }
  };

  return {
    logout: () =>
      run(() => signOut(() => api.logout(), false, deviceSignOutDeps(afterSessionChange))),
    logoutAll: () =>
      run(() => {
        const wasOnline = onlineManager.isOnline();
        return signOutEverywhere().then(
          () => null,
          (failed: unknown) => {
            setEverywhereFailure({ isUnsure: mayBeSaved(failed, wasOnline) });
            return failed instanceof Error ? failed : new Error('Sign out failed');
          },
        );
      }),
    isPending,
    error,
    everywhereFailure,
  };
};
