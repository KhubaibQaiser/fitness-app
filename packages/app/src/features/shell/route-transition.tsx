'use client';

import { Suspense, type ReactNode } from 'react';
import { OldScreenMain } from './old-screen-main';
import { RouteTransitionView } from './route-transition-view';

/**
 * The panel frame's content under F4's route transition. The transition needs the URL, which Next cannot read
 * while it builds the static shell of a `[clientId]` route, so the static shell has the empty main landmark
 * there; the page content of those routes waits for the URL anyway (their `loading.tsx`).
 */
export const RouteTransition = ({ children }: { children: ReactNode }) => (
  <Suspense fallback={<OldScreenMain />}>
    <RouteTransitionView>
      <OldScreenMain>{children}</OldScreenMain>
    </RouteTransitionView>
  </Suspense>
);
