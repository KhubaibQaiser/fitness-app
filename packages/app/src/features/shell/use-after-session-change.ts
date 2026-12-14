'use client';

import { useCallback } from 'react';
import { useAppRouter } from './use-app-router';

/**
 * After sign-in or sign-out, web moves to the page for the new session (`.native.ts` leaves it to the guard).
 */
export const useAfterSessionChange = (): ((href: '/' | '/login') => void) => {
  const router = useAppRouter();
  // Stable, so the gate's effect runs once per 401 rather than on every render.
  return useCallback(
    (href) => {
      router.replace(href);
    },
    [router],
  );
};
