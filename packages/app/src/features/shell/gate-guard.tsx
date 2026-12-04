'use client';

import { useEffect, type ReactNode } from 'react';
import { ApiError } from '@gymos/contracts';
import { LoadingState } from '@gymos/ui';
import { useMe } from '../../api';
import { setSessionPresence } from './session-presence';
import { useAfterSessionChange } from './use-after-session-change';

export { AUTH_HINT_KEY } from './session-presence';

/**
 * Overlay + sign-out only after silent refresh already failed (401). Not a first-paint router. Web moves
 * to /signed-out, which removes the dead cookies and continues to /login; native's root guard moves by
 * itself once the session flips (bug D).
 */
export const GateGuard = ({ children }: { children: ReactNode }) => {
  const me = useMe();
  const afterSessionChange = useAfterSessionChange();

  const authBlocked = me.error instanceof ApiError && me.error.status === 401;

  useEffect(() => {
    if (me.isSuccess) setSessionPresence(true);
  }, [me.isSuccess]);

  useEffect(() => {
    if (!authBlocked) return;
    setSessionPresence(false);
    afterSessionChange('/signed-out');
  }, [authBlocked, afterSessionChange]);

  if (authBlocked) return <LoadingState label="Redirecting…" />;
  return <>{children}</>;
};
