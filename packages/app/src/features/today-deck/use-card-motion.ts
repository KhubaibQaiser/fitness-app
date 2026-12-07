'use client';

import { useLayoutEffect, useRef, type RefObject } from 'react';
import { depthTransform, STACK } from './today-deck-layout';
import { transitionCss } from './today-motion-style';

export type CardMotion = {
  depth: number;
  /** Leaving the kept four (a filter or a back step): fade where it stands (5.3). */
  gone: boolean;
  /** Part of the entrance's deal (5.1). */
  deal: boolean;
  reduced: boolean;
};

const at = (el: HTMLElement, transform: string, opacity: number) => {
  el.style.transform = transform;
  el.style.opacity = String(opacity);
};

/**
 * Web: the card's place in the stack (design.md 3.5, 5.1, 5.3, 5.9). A new card starts one step behind
 * its depth (or, in the deal, 46% down and 94%) at opacity 0 and moves to its depth on the card spring.
 * Set on the element directly, so a drag on the face never fights React for the style.
 */
export const useCardMotion = (ref: RefObject<HTMLElement | null>, m: CardMotion) => {
  const mounted = useRef(false);
  const { depth, gone, deal, reduced } = m;
  useLayoutEffect(() => {
    const el = ref.current;
    if (el === null) return undefined;
    el.style.transformOrigin = '50% 0';
    el.style.zIndex = String(10 - depth);
    const to = () => at(el, depthTransform(depth), gone || depth > 2 ? 0 : 1);
    if (mounted.current) {
      to();
      return undefined;
    }
    mounted.current = true;
    el.style.transition = 'none';
    if (deal && !reduced) at(el, `translateY(${STACK.dealY * 100}%) scale(${STACK.dealScale})`, 0);
    else at(el, depthTransform(reduced ? depth : depth + 1), 0);
    // Reading the box commits the start, so the change below transitions from it.
    el.getBoundingClientRect();
    el.style.transition = transitionCss('card', reduced);
    if (!deal || reduced) {
      to();
      return undefined;
    }
    const t = setTimeout(to, (STACK.kept - 1 - depth) * STACK.dealStepMs);
    return () => clearTimeout(t);
  }, [ref, depth, gone, deal, reduced]);
};
