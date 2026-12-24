'use client';

import type { ReactNode } from 'react';
import { YStack } from '@gymos/ui';
import { FrameTransition } from './frame-transition';
import { useShellMain } from './use-shell-main';

/**
 * The main landmark of a Glass Deck screen (`RouteEntry.fullViewport`), inside the shell's frame: the screen
 * owns every pixel of the window and draws its own sky and safe-area padding. The navigation is the shell's.
 * The shell's skip link targets it by its own `useId` id: a fixed one could be in the document twice once Next keeps
 * a route that was left, hidden (ADR-0028 W4). It enters and leaves under its frame's transition (`FrameTransition`, O400).
 */
export const FullViewportFrame = ({ children }: { children: ReactNode }) => {
  const mainId = useShellMain();
  return (
    <FrameTransition>
      <YStack id={mainId} role="main" tabIndex={-1} flex={1} minHeight={0}>
        {children}
      </YStack>
    </FrameTransition>
  );
};
