'use client';

import { ViewTransition, type ReactNode } from 'react';
import { usePathname } from 'solito/navigation';
import { useNavTransition } from './use-nav-transition';

/** F4's route transition from the URL itself, so a move between two clients' pages still runs it. */
export const RouteTransitionView = ({ children }: { children: ReactNode }) => (
  <ViewTransition default={useNavTransition(usePathname() ?? '/')}>{children}</ViewTransition>
);
