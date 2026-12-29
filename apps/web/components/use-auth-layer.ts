'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { AUTH_PATH, authBaseOfPath, type AuthBase } from '@gymos/app/features/auth/auth-copy';
import { handoffCalledOff } from '@gymos/app/features/handoff/handoff-spec';
import { useHandoff } from '@gymos/app/features/handoff/use-handoff';
import { getSessionPresence } from '@gymos/app/features/shell/session-presence';

const PUBLIC: readonly string[] = Object.values(AUTH_PATH);

/** Which auth content shows, or null when the screen is not drawn: off the public routes with no hand-off running. */
export const useAuthLayer = () => {
  const pathname = usePathname();
  const router = useRouter();
  const handingOff = useHandoff().phase !== 'idle';
  const onPublic = PUBLIC.includes(pathname);
  // During the hand-off the route is already Today's: the screen keeps the content it succeeded on.
  const last = useRef<AuthBase>('signin');
  if (onPublic) last.current = authBaseOfPath(pathname);
  // Back to an auth route while the panel is on its way, the session on: Today is where the coach is going.
  const left = useRef(false);
  if (!handingOff) left.current = false;
  else if (!onPublic) left.current = true;
  const back = handingOff && onPublic && left.current;
  useEffect(
    function redirectToTodayOnBackDuringHandoff() {
      if (back && handoffCalledOff({ session: getSessionPresence(), onPublic: true }) === 'home')
        router.replace('/');
    },
    [back, router],
  );
  return {
    landmark: handingOff ? undefined : ('main' as const),
    route: onPublic || handingOff ? last.current : null,
    onRoute: (base: AuthBase) => router.push(AUTH_PATH[base]),
  };
};
