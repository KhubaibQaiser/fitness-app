'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useRef } from 'react';
import { AUTH_PATH, authBaseOfPath, type AuthBase } from '@gymos/app/features/auth/auth-copy';
import { useHandoff } from '@gymos/app/features/handoff/use-handoff';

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
  return {
    route: onPublic || handingOff ? last.current : null,
    onRoute: (base: AuthBase) => router.push(AUTH_PATH[base]),
  };
};
