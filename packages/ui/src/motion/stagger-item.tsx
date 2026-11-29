'use client';

import type { ReactNode } from 'react';
import { YStack } from 'tamagui';
import { stagger, staggerDelay } from './tokens';

/**
 * Web: the shared entrance with a 30 ms step per item, capped at five steps. Under reduced motion the
 * step is 0 ms, so the list fades in as one block.
 */
export const StaggerItem = ({ children, index }: { children: ReactNode; index: number }) => {
  const step = staggerDelay(index) / stagger.step;
  return (
    <YStack
      className={
        step > 0 ? `gymos-motion-enter gymos-motion-stagger-${step}` : 'gymos-motion-enter'
      }
    >
      {children}
    </YStack>
  );
};
