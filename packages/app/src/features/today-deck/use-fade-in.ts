'use client';

import { useLayoutEffect, useRef } from 'react';
import { cssBezier, GD_BEZIER, GD_MS } from '@gymos/ui';
import type { ViewHandle } from './today-view-handle';

/**
 * Web: a view that fades in once as it mounts, over 240 ms on CSS `ease` (the `fade` transition's timing).
 * Reduced motion: it shows at once (O236). Native: `use-fade-in.native.ts`.
 */
export const useFadeIn = (reduced: boolean) => {
  const ref = useRef<ViewHandle>(null);
  // Read at mount only: the fade belongs to the mount, not to a later change of the setting.
  const atMount = useRef(reduced);
  useLayoutEffect(function animateEntrance() {
    const el = ref.current as unknown;
    if (atMount.current || !(el instanceof Element)) return undefined;
    const run = el.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: GD_MS.move,
      easing: cssBezier(GD_BEZIER.ease),
    });
    return () => run.cancel();
  }, []);
  return ref;
};
