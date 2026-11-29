'use client';

import Animated from 'react-native-reanimated';
import type { SkeletonCrossfadeProps } from './types';
import { useCrossfadeTransitions } from './use-crossfade-transitions.native';
import { useSkeletonGate } from './use-skeleton-gate';

/**
 * Native: the same gate; Reanimated keeps the exiting skeleton in place while the content fades in
 * over it, so the swap is a crossfade with no travel.
 */
export const SkeletonCrossfade = ({ loading, skeleton, children }: SkeletonCrossfadeProps) => {
  const { phase, fromSkeleton } = useSkeletonGate(loading);
  const { entering, exiting } = useCrossfadeTransitions();
  if (phase === 'idle') return null;
  if (phase === 'skeleton') {
    return (
      <Animated.View key="skeleton" exiting={exiting}>
        {skeleton}
      </Animated.View>
    );
  }
  return (
    <Animated.View key="content" {...(fromSkeleton ? { entering } : null)}>
      {children}
    </Animated.View>
  );
};
