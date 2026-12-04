'use client';

import { useCallback } from 'react';
import { useRouter } from 'solito/navigation';

/**
 * After sign-in or sign-out, web moves to the page for the new session (`.native.ts` leaves it to the guard).
 * `/signed-out` is the web route gate's path that removes the session cookies and continues to /login.
 */
export const useAfterSessionChange = (): ((href: '/' | '/login' | '/signed-out') => void) => {
  const router = useRouter();
  // Stable, so the gate's effect runs once per 401 rather than on every render.
  return useCallback(
    (href) => {
      router.replace(href);
    },
    [router],
  );
};
