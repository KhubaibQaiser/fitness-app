'use client';

import { useEffect, useRef, type ComponentRef } from 'react';
import type { View } from 'react-native';
import { GD_SKELETON, useReducedMotion } from '@gymos/ui';

/**
 * Web: a skeleton block's breath (9.8): opacity to .35 and back, 1.3 s `ease-in-out`, alternating, forever.
 * Each block starts its own copy in the same commit, so all breathe in phase. Reduced motion: no animation.
 */
export const useGdBreath = () => {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const reduced = useReducedMotion();
  useEffect(
    function cycleSkeletonOpacity() {
      const el: unknown = ref.current;
      if (reduced || !(el instanceof Element)) return undefined;
      const run = el.animate([{ opacity: 1 }, { opacity: GD_SKELETON.breathOpacity }], {
        duration: GD_SKELETON.breathMs,
        easing: 'ease-in-out',
        iterations: Infinity,
        direction: 'alternate',
      });
      return () => run.cancel();
    },
    [reduced],
  );
  return ref;
};
