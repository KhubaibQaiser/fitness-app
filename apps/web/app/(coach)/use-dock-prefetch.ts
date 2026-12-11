'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { prefetchDock } from '../../lib/dock-prefetch';

type Options = Parameters<ReturnType<typeof useRouter>['prefetch']>[1];

/**
 * Prefetches the five top-level routes from the shell, which draws both navigations (the sidebar from 1024, the
 * dock under it) and sends a tap through `router.push`, not a link. Every route reads the session cookie, so each
 * is dynamic: Next prefetches it only up to its `loading.js` boundary (prefetching guide, "static vs. dynamic"),
 * never its server render, so this makes no API call. Production only: in development Next does nothing.
 */
export const useDockPrefetch = () => {
  const router = useRouter();
  const pathname = usePathname();
  useEffect(
    // The docs give `{ onInvalidate }` alone (use-router, since 15.4); the typings still ask for an internal `kind`.
    () => prefetchDock({ prefetch: (href, o) => router.prefetch(href, o as Options) }),
    // Again on every route change: a visit replaces that route's prefetched entry with its loaded one, which
    // expires at once (dynamic routes are not kept), so a tab just left would have no loading boundary next time. `pathname` is only the restart trigger.
    [router, pathname],
  );
};
