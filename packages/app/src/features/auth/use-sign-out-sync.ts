'use client';

import { useEffect } from 'react';
import { retryPendingSignOut } from '@gymos/contracts';
import { setSessionPresence } from '../shell/session-presence';
import { useAfterSessionChange } from '../shell/use-after-session-change';
import { onSignOutElsewhere } from './sign-out-channel';

/**
 * Keeps sign-out whole across loads and tabs (ADR-0029 Z5): on load, a sign-out that never reached the API is
 * sent now; when another tab signs out, this one forgets the session (presence off clears the query cache) and
 * goes to /login.
 */
export const useSignOutSync = (): void => {
  const afterSessionChange = useAfterSessionChange();

  useEffect(() => {
    void retryPendingSignOut();
  }, []);

  useEffect(
    () =>
      onSignOutElsewhere(() => {
        setSessionPresence(false);
        afterSessionChange('/login');
      }),
    [afterSessionChange],
  );
};
