'use client';

import type { ReactNode } from 'react';
import { YStack } from '@gymos/ui';

/**
 * The main landmark of a Glass Deck screen (`RouteEntry.fullViewport`), inside the shell's frame: the screen
 * owns every pixel of the window and draws its own sky and safe-area padding. The navigation is the shell's.
 * It has no id: nothing links to it, and a fixed one could be in the document twice once Next keeps a route that
 * was left, hidden (ADR-0028 W4).
 */
export const FullViewportFrame = ({ children }: { children: ReactNode }) => (
  <YStack role="main" tabIndex={-1} flex={1} minHeight={0}>
    {children}
  </YStack>
);
