'use client';

import { useLayoutEffect, useRef, type ComponentRef } from 'react';
import type { View } from 'tamagui';
import { GD_ICON_SWAP, gdAnimate, gdIconSwapFrames, useReducedMotion } from '@gymos/ui';

/**
 * Web: one icon of a swap. When `active` changes it leaves or arrives on Web Animations before the change
 * paints; the first render and a change of the motion setting alone play nothing. Reduced motion keeps only
 * the opacity (`gdAnimate`). Native: `.native.ts`.
 */
export const useGdIconSwapItem = (active: boolean) => {
  const reduced = useReducedMotion();
  const node = useRef<ComponentRef<typeof View>>(null);
  const was = useRef(active);
  useLayoutEffect(
    function animateWebIconSwap() {
      if (was.current === active) return;
      was.current = active;
      const el = node.current;
      if (!(el instanceof HTMLElement)) return;
      void gdAnimate(
        el,
        gdIconSwapFrames(active ? 'arriving' : 'leaving'),
        { dur: GD_ICON_SWAP.ms, ease: GD_ICON_SWAP.ease },
        { reduced },
      );
    },
    [active, reduced],
  );
  return { node };
};
