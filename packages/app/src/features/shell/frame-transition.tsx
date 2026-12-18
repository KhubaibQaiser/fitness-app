'use client';

import { ViewTransition, type ReactNode } from 'react';
import { BY_TYPE } from './route-transition-view';

/**
 * A frame's own route transition (motion.md §4.2 across frames, ruling O400): the outermost node of each group's
 * frame (`FullViewportFrame`, `PanelFrame`). A move between `(viewport)` and `(panel)` mounts one frame and hides
 * the other, and React gives `enter` and `exit` only to a ViewTransition with no DOM node above it in that subtree,
 * so the frame's own transition must sit above its first element. It never updates: a move inside a frame stays as
 * it was (the panel's `RouteTransitionView`; none on a Glass Deck screen).
 */
export const FrameTransition = ({ children }: { children: ReactNode }) => (
  <ViewTransition enter={BY_TYPE} exit={BY_TYPE} default="none">
    {children}
  </ViewTransition>
);
