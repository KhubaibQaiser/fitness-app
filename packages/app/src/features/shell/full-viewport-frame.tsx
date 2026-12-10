'use client';

import type { ReactNode } from 'react';
import { YStack } from '@gymos/ui';

/**
 * The main landmark of a Glass Deck screen (`RouteEntry.fullViewport`), inside the shell's frame: the screen
 * owns every pixel of the window and draws its own sky and safe-area padding. The navigation is the shell's.
 */
export const FullViewportFrame = ({ children }: { children: ReactNode }) => (
  <YStack id="main" role="main" tabIndex={-1} flex={1} minHeight={0}>
    {children}
  </YStack>
);
