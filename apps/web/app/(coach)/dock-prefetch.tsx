'use client';

import { useDockPrefetch } from './use-dock-prefetch';

/**
 * The dock prefetch as its own leaf: it reads the pathname, which on a `[clientId]` route is URL data, so the
 * shell renders it under Suspense and the rest of the shell stays in the static HTML (ADR-0028 W4). Draws nothing.
 */
export const DockPrefetch = () => {
  useDockPrefetch();
  return null;
};
