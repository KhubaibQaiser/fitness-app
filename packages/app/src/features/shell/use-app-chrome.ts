'use client';

import { getAppRouteChromePolicy, type AppRouteChromePolicy } from './route-chrome-policy';
import { useShellPattern } from './shell-pattern';

/**
 * Route-only chrome policy on web, from the route pattern the `@chrome` slot names (ADR-0028 W4-shell), so the
 * static shell of `/clients/[clientId]/…` is built without the URL. Its `pathname` is that pattern; read an id
 * from `useParams` (`use-route-client-id.ts`). Native reads the platform façade instead
 * (`use-app-chrome.native.ts`, F6 requirement 7). Viewport presentation is owned by the shell's CSS, so SSR
 * and hydration never swap structure.
 */
export const useAppChrome = (): AppRouteChromePolicy => {
  const pattern = useShellPattern();
  if (pattern === null) throw new Error('useAppChrome needs the @chrome slot’s pattern (AppShell)');
  return getAppRouteChromePolicy(pattern);
};
