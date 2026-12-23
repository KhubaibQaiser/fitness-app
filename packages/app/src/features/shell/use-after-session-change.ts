'use client';

import { useCallback } from 'react';
import { loadLogin, type LoginNotice } from './login-notice';
import { useAppRouter } from './use-app-router';

export type AfterSessionChange = (href: '/' | '/login', notice?: LoginNotice) => void;

/**
 * After sign-in or sign-out, web moves to the page for the new session (`.native.ts` leaves it to the guard).
 */
export const useAfterSessionChange = (): AfterSessionChange => {
  const router = useAppRouter();
  // Stable, so the gate's effect runs once per 401 rather than on every render.
  return useCallback(
    (href, notice) => {
      if (href === '/login') loadLogin(notice);
      else router.replace(href);
    },
    [router],
  );
};
