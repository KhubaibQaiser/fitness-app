'use client';

import { createContext } from 'react';

/**
 * Prefetches a route for `useAppRouter.push`. Solito's router has no `prefetch`, and this package does not depend
 * on Next, so the web app's shell provides Next's (`apps/web/app/(coach)/coach-shell.tsx`). With no provider (native,
 * tests) it does nothing: the stack navigator has no prefetch.
 */
export const RouterPrefetchContext = createContext<(href: string) => void>(() => undefined);
