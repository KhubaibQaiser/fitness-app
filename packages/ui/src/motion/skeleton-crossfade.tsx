'use client';

import { YStack } from 'tamagui';
import type { SkeletonCrossfadeProps } from './types';
import { useSkeletonCrossfade } from './use-skeleton-crossfade';

/**
 * Skeleton to content (motion.md §5.10): nothing for waits under 300 ms, the skeleton for at least
 * 300 ms once shown, then a pure crossfade (content in 220 ms, skeleton out 140 ms; 120 ms reduced).
 * The skeleton should match the content's layout, so the swap has no travel.
 */
export const SkeletonCrossfade = ({ loading, skeleton, children }: SkeletonCrossfadeProps) => {
  const { phase, fromSkeleton, overlay } = useSkeletonCrossfade(loading);
  if (phase === 'idle') return null;
  if (phase === 'skeleton') return <>{skeleton}</>;
  return (
    <YStack position="relative">
      <YStack className={fromSkeleton ? 'gymos-motion-crossfade-in' : ''}>{children}</YStack>
      {overlay ? (
        <YStack
          className="gymos-motion-crossfade-out"
          position="absolute"
          top={0}
          left={0}
          right={0}
          pointerEvents="none"
          aria-hidden
        >
          {skeleton}
        </YStack>
      ) : null}
    </YStack>
  );
};
