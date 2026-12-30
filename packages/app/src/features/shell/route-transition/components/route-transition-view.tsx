'use client';

import { ViewTransition, type ReactNode } from 'react';
import { BY_TYPE } from '../../nav-transition';

/**
 * F4's route transition (F6 requirement 3, motion.md §4.2), from the navigation's transition type, so it reads no
 * URL. The map is the default for enter, exit and update, as the single class was.
 */
export const RouteTransitionView = ({ children }: { children: ReactNode }) => (
  <ViewTransition default={BY_TYPE}>{children}</ViewTransition>
);
