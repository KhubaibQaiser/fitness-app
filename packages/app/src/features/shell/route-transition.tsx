'use client';

import type { ReactNode } from 'react';
import { OldScreenMain } from './old-screen-main';
import { RouteTransitionView } from './route-transition-view';

/** The old frame's content under F4's route transition. No Suspense: the transition reads no URL (ADR-0028, O362). */
export const RouteTransition = ({ children }: { children: ReactNode }) => (
  <RouteTransitionView>
    <OldScreenMain>{children}</OldScreenMain>
  </RouteTransitionView>
);
