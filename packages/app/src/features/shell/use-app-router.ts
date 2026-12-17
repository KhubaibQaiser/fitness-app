'use client';

import { useContext, useMemo } from 'react';
import { useRouter } from 'solito/navigation';
import { navTransitionTypes } from './nav-transition';
import { RouterPrefetchContext } from './router-prefetch-context';

/**
 * Web: the app's router. `push` and `replace` tag the navigation with its transition type, which F4's route
 * transition maps to a class (`route-transition-view.tsx`). The path on show is read when the coach navigates, not
 * while drawing (Next `linking-and-navigating.md`: read `window.location` in the handler). `push` prefetches the
 * route first (`use-router.md`: prefetch before a programmatic move), so a typed move into a panel route has its
 * `loading` boundary and runs the transition like a link does. `back` stays untyped, so it runs no route
 * transition, like the browser's Back. Native: `use-app-router.native.ts`.
 */
export const useAppRouter = () => {
  const router = useRouter();
  const prefetch = useContext(RouterPrefetchContext);
  return useMemo(() => {
    const types = (href: string) => ({
      transitionTypes: navTransitionTypes(window.location.pathname, href),
    });
    return {
      push: (href: string) => {
        prefetch(href);
        router.push(href, types(href));
      },
      replace: (href: string) => router.replace(href, types(href)),
      back: router.back,
    };
  }, [router, prefetch]);
};
