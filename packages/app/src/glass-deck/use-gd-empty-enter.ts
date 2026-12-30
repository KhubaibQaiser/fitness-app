'use client';

import { useEffect, useRef, type ComponentRef } from 'react';
import type { View } from 'react-native';
import { cssBezier, GD_BEZIER, GD_EMPTY_NOTE, GD_MS, gdAnimate, useReducedMotion } from '@gymos/ui';

/**
 * Web: the empty note arrives (9.7): opacity over 240 ms, scale .96 to 1 over 440 ms on the card curve.
 * Reduced motion keeps the fade (120 ms) and drops the scale. Runs once, when the note mounts.
 */
export const useGdEmptyEnter = () => {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const reduced = useReducedMotion();
  const played = useRef(false);
  useEffect(
    function animateEmptyNoteArrival() {
      const el: unknown = ref.current;
      if (played.current || !(el instanceof Element)) return;
      played.current = true;
      void gdAnimate(
        el,
        [{ opacity: 0 }, { opacity: 1 }],
        { dur: GD_MS.move, ease: cssBezier(GD_BEZIER.ease) },
        { reduced },
      );
      void gdAnimate(
        el,
        [{ transform: `scale(${GD_EMPTY_NOTE.scaleFrom})` }, { transform: 'none' }],
        { dur: GD_MS.card, ease: cssBezier(GD_BEZIER.card) },
        { reduced },
      );
    },
    [reduced],
  );
  return ref;
};
