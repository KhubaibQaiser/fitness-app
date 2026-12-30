'use client';

import { useLayoutEffect, useRef } from 'react';
import { gdAnimate, useReducedMotion } from '@gymos/ui';
import { notFoundEntrance, type NotFoundPart } from './not-found-spec';

/**
 * Web: the 404's entrance (inbox design.md 7.9), once, when the parts first mount (`ready`), before the first
 * paint so nothing shows before it starts. Reduced motion fades the area in as one block, 120 ms `linear`
 * (7.10). A part the entrance names but the screen did not mount is a bug, so it throws.
 */
export const useNotFoundEntrance = (signedIn: boolean, ready: boolean) => {
  const parts = useRef<Partial<Record<NotFoundPart | 'area', Element>>>({});
  const reduced = useReducedMotion();
  const played = useRef(false);
  useLayoutEffect(
    function playEntranceBeforePaint() {
      if (!ready || played.current) return;
      played.current = true;
      const at = (part: NotFoundPart | 'area'): Element => {
        const el = parts.current[part];
        if (el === undefined) throw new Error(`404 entrance: the ${part} is not mounted`);
        return el;
      };
      if (reduced) {
        void gdAnimate(at('area'), [{ opacity: 0 }, { opacity: 1 }], {}, { reduced: true });
        return;
      }
      for (const step of notFoundEntrance(signedIn))
        void gdAnimate(
          at(step.part),
          step.keyframes,
          { dur: step.dur, ease: step.ease, delay: step.delay },
          { reduced: false },
        );
    },
    [ready, reduced, signedIn],
  );
  return {
    /** A ref for one animated part; on web React Native hands it the DOM element. */
    bind:
      (part: NotFoundPart | 'area') =>
      (node: unknown): void => {
        if (node instanceof Element) parts.current[part] = node;
      },
  };
};
