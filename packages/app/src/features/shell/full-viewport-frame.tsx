'use client';

import type { ReactNode } from 'react';
import { YStack } from '@gymos/ui';

/**
 * The shell for a Glass Deck screen (`RouteEntry.fullViewport`): nothing but the viewport and the main
 * landmark. The old top bar, sidebar and tab bar are not rendered, so the screen owns every pixel and
 * nothing has to be painted over them. The screen draws its own sky, dock and safe-area padding.
 */
export const FullViewportFrame = ({ children }: { children: ReactNode }) => (
  <YStack height="100dvh" width="100%" position="relative" overflow="hidden">
    <YStack id="main" role="main" tabIndex={-1} flex={1} minHeight={0}>
      {children}
    </YStack>
  </YStack>
);
