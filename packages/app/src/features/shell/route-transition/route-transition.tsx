'use client';

import type { ReactNode } from 'react';
import { OldScreenMain } from '../old-screen-main';
import { RouteTransitionView } from './components/route-transition-view';

/** The old frame's content under F4's route transition. No Suspense: the transition reads no URL (ADR-0028, O362). */
export const RouteTransition = ({ mainId, children }: { mainId: string; children: ReactNode }) => (
  <RouteTransitionView>
    <OldScreenMain id={mainId}>{children}</OldScreenMain>
  </RouteTransitionView>
);
