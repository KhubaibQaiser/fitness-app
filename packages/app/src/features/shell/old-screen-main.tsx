'use client';

import type { ReactNode } from 'react';
import { YStack } from '@gymos/ui';

/** The main landmark of a screen in the old frame, under its top bar. */
export const OldScreenMain = ({ children }: { children?: ReactNode }) => (
  <YStack id="main" role="main" tabIndex={-1} flex={1} minHeight={0} overflow="hidden">
    {children}
  </YStack>
);
