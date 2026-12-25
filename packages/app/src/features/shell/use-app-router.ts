'use client';

import { useMemo } from 'react';
import { useRouter } from 'solito/navigation';
import { tellLeaving } from '../../lib/leaving';
import { navTransitionTypes } from './nav-transition';

/**
 * Web: the app's router. `push` and `replace` tag the navigation with its transition type, which F4's route
 * transition maps to a class (`route-transition-view.tsx`). The path on show is read when the coach navigates, not
 * while drawing (Next `linking-and-navigating.md`: read `window.location` in the handler). `back` stays untyped,
 * so it runs no route transition, like the browser's Back. Native: `use-app-router.native.ts`.
 */
export const useAppRouter = () => {
  const router = useRouter();
  return useMemo(() => {
    const types = (href: string) => ({
      transitionTypes: navTransitionTypes(window.location.pathname, href),
    });
    return {
      push: (href: string) => {
        tellLeaving(href);
        router.push(href, types(href));
      },
      replace: (href: string) => {
        tellLeaving(href);
        router.replace(href, types(href));
      },
      back: () => {
        tellLeaving(null);
        router.back();
      },
    };
  }, [router]);
};
