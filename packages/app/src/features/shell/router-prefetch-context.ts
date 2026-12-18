'use client';

import { createContext } from 'react';

/** Next's `router.prefetch` options that matter here: `onInvalidate` runs when the prefetched entry goes stale. */
export type PrefetchOptions = { onInvalidate?: () => void };

/**
 * Prefetches a route for `useRoutePrefetch`. Solito's router has no `prefetch`, and this package does not depend
 * on Next, so the web app's shell provides Next's (`apps/web/app/(coach)/coach-shell.tsx`). With no provider (native,
 * tests) it does nothing: the stack navigator has no prefetch.
 */
export const RouterPrefetchContext = createContext<
  (href: string, options?: PrefetchOptions) => void
>(() => undefined);
