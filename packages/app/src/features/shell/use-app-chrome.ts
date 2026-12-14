'use client';

import { getAppRouteChromePolicy, type AppRouteChromePolicy } from './route-chrome-policy';
import { useWebPathname } from './use-web-pathname';

/**
 * Route-only chrome policy on web: Next's pathname through Solito. Read by screens (`AppScreen`), which render
 * under their route's `loading.tsx`, never by the shell's frame (ADR-0028 W4-shell v2: the frame is the route
 * group). Native reads the platform façade instead (`use-app-chrome.native.ts`, F6 requirement 7). Viewport
 * presentation is owned by the shell's CSS, so SSR and hydration never swap structure.
 */
export const useAppChrome = (): AppRouteChromePolicy =>
  getAppRouteChromePolicy(useWebPathname('useAppChrome'));
