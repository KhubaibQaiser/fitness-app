'use client';

import { useEffect, useRef, useState } from 'react';
import { createSkeletonGate, type SkeletonPhase } from './skeleton-gate';

/**
 * The skeleton gate as React state. `fromSkeleton` is true when the content replaced a shown
 * skeleton, the only case that crossfades; a fast load just shows the content.
 */
export const useSkeletonGate = (loading: boolean) => {
  // `swap` counts skeleton-to-content swaps, so a crossfade can tell one swap from the next.
  const [state, setState] = useState<{ phase: SkeletonPhase; fromSkeleton: boolean; swap: number }>(
    { phase: loading ? 'idle' : 'content', fromSkeleton: false, swap: 0 },
  );
  const gate = useRef<ReturnType<typeof createSkeletonGate> | null>(null);
  const initialLoading = useRef(loading);

  useEffect(function initializeSkeletonGate() {
    const created = createSkeletonGate(initialLoading.current, (phase, previous) =>
      setState((current) => ({
        phase,
        fromSkeleton: previous === 'skeleton',
        swap: current.swap + (previous === 'skeleton' ? 1 : 0),
      })),
    );
    gate.current = created;
    return created.dispose;
  }, []);

  useEffect(
    function syncSkeletonLoading() {
      gate.current?.setLoading(loading);
    },
    [loading],
  );

  return state;
};
