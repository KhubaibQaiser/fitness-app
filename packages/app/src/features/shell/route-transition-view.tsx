'use client';

import { ViewTransition, type ReactNode } from 'react';

// The class for each navigation's type (`navTransitionTypes`, tagged by `useAppRouter` and `AppLink`). A transition
// without a type (browser Back, a refresh, a Suspense reveal, an update inside the screen) runs nothing.
export const BY_TYPE = {
  'nav-forward': 'nav-forward',
  'nav-back': 'nav-back',
  'nav-peer': 'nav-peer',
  default: 'none',
};

/**
 * F4's route transition (F6 requirement 3, motion.md §4.2), from the navigation's transition type, so it reads no
 * URL. The map is the default for enter, exit and update, as the single class was.
 */
export const RouteTransitionView = ({ children }: { children: ReactNode }) => (
  <ViewTransition default={BY_TYPE}>{children}</ViewTransition>
);
