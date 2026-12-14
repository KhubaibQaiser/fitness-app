'use client';

import type { ReactNode } from 'react';
import { YStack } from '@gymos/ui';
import type { GdDockHref } from '../../glass-deck/gd-dock-items';
import { GdShell } from '../../glass-deck/gd-shell';
import { HANDOFF_FRAME_ATTR } from '../handoff/handoff-spec';
import { ShellDock } from './shell-dock';
import { useShellReady } from './use-shell-ready';

/**
 * The window of every signed-in coach screen on web: the viewport and, mounted once above the routes, the
 * Glass Deck navigation (the sidebar from 1024, the dock under it). A stacking context of its own, so the
 * navigation stays under the auth layer during the sign-in hand-off.
 */
export const ShellFrame = ({
  children,
  current,
}: {
  children: ReactNode;
  /** The current item for a page that is not under one of the five routes (the dev fixture of Today). */
  current?: GdDockHref;
}) => {
  const ready = useShellReady();
  return (
    <YStack
      height="100dvh"
      width="100%"
      position="relative"
      overflow="hidden"
      zIndex={0}
      {...{ [HANDOFF_FRAME_ATTR]: '' }}
    >
      <GdShell ready={ready} dock={(enters) => <ShellDock current={current} enters={enters} />}>
        {children}
      </GdShell>
    </YStack>
  );
};
