'use client';

import { usePathname } from 'solito/navigation';
import { getAppRouteChromePolicy, type AppRouteChromePolicy } from './route-chrome-policy';

/**
 * Route-only chrome policy on web: Next's pathname through Solito. Native reads the platform façade
 * instead (`use-app-chrome.native.ts`, F6 requirement 7). Viewport presentation is owned by the shell's
 * CSS, so SSR and hydration never swap structure.
 */
export const useAppChrome = (): AppRouteChromePolicy =>
  getAppRouteChromePolicy(usePathname() ?? '/');
