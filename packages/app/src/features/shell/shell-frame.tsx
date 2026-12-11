'use client';

import type { ReactNode } from 'react';
import { YStack } from '@gymos/ui';
import type { GdDockHref } from '../../glass-deck/gd-dock-items';
import { GD_FRAME_CLASS } from '../../glass-deck/gd-screen-web-css';
import { GdShell } from '../../glass-deck/gd-shell';
import { HANDOFF_FRAME_ATTR } from '../handoff/handoff-spec';
import { useShellNav } from './use-shell-nav';

/**
 * The window of every signed-in coach screen on web: the viewport and, mounted once above the routes, the
 * Glass Deck navigation (the sidebar from 1024, the dock under it). A stacking context of its own, so the
 * navigation stays under the auth layer during the sign-in hand-off. Under 1024, while it holds a screen on the
 * shared layer (`GdScreen`), it grows with the content and the document scrolls (ADR-0025).
 */
export const ShellFrame = ({
  children,
  current,
}: {
  children: ReactNode;
  /** The current item for a page that is not under one of the five routes (the dev fixture of Today). */
  current?: GdDockHref;
}) => {
  const nav = useShellNav(current);
  return (
    <YStack
      height="100dvh"
      width="100%"
      position="relative"
      overflow="hidden"
      zIndex={0}
      className={`gd-window-h ${GD_FRAME_CLASS}`}
      {...{ [HANDOFF_FRAME_ATTR]: '' }}
    >
      <GdShell active={nav.active} onNavigate={nav.go} ready={nav.ready}>
        {children}
      </GdShell>
    </YStack>
  );
};
