'use client';

import { useContext, useEffect } from 'react';
import { RouterPrefetchContext } from './router-prefetch-context';

/**
 * Prefetches `href` (or each of a list) once the control that goes there draws, as Next does for a `Link` in view
 * (`link.md`) and as `prefetching.md` does by hand (`router.prefetch` in an effect), and again each time Next says
 * the entry went stale (`onInvalidate`), as `apps/web/lib/dock-prefetch.ts` does. For a typed move off a button (a
 * Glass Deck button is a pressable, not a link), so the route is ready at the press and its frame's transition starts
 * at once (finding 7, O400). A prefetch at the press itself starts in the same tick as the push and readies nothing.
 * `null` prefetches nothing. Native: the context's default does nothing.
 */
export const useRoutePrefetch = (href: string | readonly string[] | null) => {
  const prefetch = useContext(RouterPrefetchContext);
  // A list is keyed by its content, so a new array of the same routes prefetches nothing again.
  const key = href === null ? null : typeof href === 'string' ? href : href.join('\n');
  useEffect(
    function registerRoutePrefetch() {
      if (key === null || key === '') return undefined;
      let stopped = false;
      const run = (route: string) => {
        if (!stopped) prefetch(route, { onInvalidate: () => run(route) });
      };
      key.split('\n').forEach(run);
      return () => {
        stopped = true;
      };
    },
    [prefetch, key],
  );
};
