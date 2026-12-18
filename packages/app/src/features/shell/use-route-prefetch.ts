'use client';

import { useContext, useEffect } from 'react';
import { RouterPrefetchContext } from './router-prefetch-context';

/**
 * Prefetches `href` once the control that goes there draws, as Next does for a `Link` in view (`link.md`) and as
 * `prefetching.md` does by hand (`router.prefetch` in an effect). For a typed move off a button (a Glass Deck
 * button is a pressable, not a link), so the route is ready at the press and its frame's transition starts at
 * once (finding 7, O400). A prefetch at the press itself starts in the same tick as the push and readies nothing.
 * `null` prefetches nothing. Native: the context's default does nothing.
 */
export const useRoutePrefetch = (href: string | null) => {
  const prefetch = useContext(RouterPrefetchContext);
  useEffect(() => {
    if (href !== null) prefetch(href);
  }, [prefetch, href]);
};
