'use client';

import { ViewTransition, type ReactNode } from 'react';

// The class for each navigation's type (`navTransitionTypes`, tagged by `useAppRouter` and `AppLink`). A transition
// without a type (browser Back, a refresh, a Suspense reveal, an update inside the screen) runs nothing.
const BY_TYPE = {
  'nav-forward': 'nav-forward',
  'nav-back': 'nav-back',
  'nav-peer': 'nav-peer',
  default: 'none',
};

/**
 * F4's route transition (F6 requirement 3, motion.md §4.2), from the navigation's transition type, so it reads no
 * URL. The frame leaving with the old screen runs nothing, as before.
 */
export const RouteTransitionView = ({ children }: { children: ReactNode }) => (
  <ViewTransition default={BY_TYPE} exit="none">
    {children}
  </ViewTransition>
);
