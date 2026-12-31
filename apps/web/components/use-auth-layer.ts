'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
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
  const [last, setLast] = useState<AuthBase>('signin');
  const route = onPublic ? authBaseOfPath(pathname) : last;
  if (route !== last) setLast(route);
  // Back to an auth route while the panel is on its way, the session on: Today is where the coach is going.
  const [left, setLeft] = useState(false);
  const leftDuringHandoff = handingOff && (left || !onPublic);
  if (leftDuringHandoff !== left) setLeft(leftDuringHandoff);
  const back = onPublic && leftDuringHandoff;
  useEffect(
    function redirectToTodayOnBackDuringHandoff() {
      if (back && handoffCalledOff({ session: getSessionPresence(), onPublic: true }) === 'home')
        router.replace('/');
    },
    [back, router],
  );
  return {
    landmark: handingOff ? undefined : ('main' as const),
    route: onPublic || handingOff ? route : null,
    onRoute: (base: AuthBase) => router.push(AUTH_PATH[base]),
  };
};
