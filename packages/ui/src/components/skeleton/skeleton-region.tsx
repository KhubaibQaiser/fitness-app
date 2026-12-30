'use client';

import { useState, type ComponentProps, type ReactNode } from 'react';
import { Animated } from 'react-native';
import { YStack } from 'tamagui';
import { PulseContext, usePulseLoop } from './use-skeleton-pulse';

/** One pulse drives every bone in the region — cheaper than per-bone loops. */
export const SkeletonRegion = ({
  children,
  label = 'Loading',
  gap,
}: {
  children: ReactNode;
  label?: string;
  gap?: ComponentProps<typeof YStack>['gap'];
}) => {
  const [opacity] = useState(() => new Animated.Value(0.45));
  usePulseLoop(opacity, true);

  return (
    <PulseContext.Provider value={opacity}>
      <YStack width="100%" gap={gap} role="status" aria-busy aria-live="polite" aria-label={label}>
        {children}
      </YStack>
    </PulseContext.Provider>
  );
};
