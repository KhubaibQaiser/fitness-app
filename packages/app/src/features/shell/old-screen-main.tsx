'use client';

import type { ReactNode } from 'react';
import { YStack } from '@gymos/ui';

/** The main landmark of a screen in the old frame, under its top bar. `id` is the frame's, for its skip link. */
export const OldScreenMain = ({ id, children }: { id: string; children?: ReactNode }) => (
  <YStack id={id} role="main" tabIndex={-1} flex={1} minHeight={0} overflow="hidden">
    {children}
  </YStack>
);
