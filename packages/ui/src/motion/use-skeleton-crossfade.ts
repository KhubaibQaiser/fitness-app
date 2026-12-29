'use client';

import { useEffect, useState } from 'react';
import { duration } from './tokens';
import { useSkeletonGate } from './use-skeleton-gate';

/**
 * Web: the gate plus the leaving skeleton, kept as an overlay for its 140 ms fade out. The content is
 * committed at once; the timer only removes the faded overlay.
 */
export const useSkeletonCrossfade = (loading: boolean) => {
  const { phase, fromSkeleton, swap } = useSkeletonGate(loading);
  const [cleared, setCleared] = useState(0);
  const overlay = phase === 'content' && fromSkeleton && swap !== cleared;

  useEffect(
    function removeFadedSkeleton() {
      if (!overlay) return;
      const timer = setTimeout(() => setCleared(swap), duration.fast);
      return () => clearTimeout(timer);
    },
    [overlay, swap],
  );

  return { phase, fromSkeleton, overlay };
};
