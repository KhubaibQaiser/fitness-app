'use client';

import { useEffect, type ReactNode } from 'react';
import { ApiError, currentSessionHint, isSessionHintLive, markSignedOut } from '@gymos/contracts';
import { LoadingState } from '@gymos/ui';
import { useMe } from '../../api';
import { setSessionPresence } from './session-presence';
import { useAfterSessionChange } from './use-after-session-change';

/**
 * Overlay + sign-out only after silent refresh already failed (401): the client's `ensureFreshSession`
 * tried once and then stops refreshing until a new sign-in. Not a first-paint router. On web
 * presence is the `gymos_hint` cookie, and `setSessionPresence(false)` marks this page signed out. Web moves
 * to /login; a hint still live (the API did not clear it) is marked `signed-out` first, so the proxy serves
 * /login instead of bouncing back (ADR-0029 Z5). Native's root guard moves by itself once the session flips
 * (bug D).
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
    if (isSessionHintLive(currentSessionHint(), Date.now())) markSignedOut();
    setSessionPresence(false);
    afterSessionChange('/login');
  }, [authBlocked, afterSessionChange]);

  if (authBlocked) return <LoadingState label="Redirecting…" />;
  return <>{children}</>;
};
