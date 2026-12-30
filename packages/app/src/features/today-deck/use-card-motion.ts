'use client';

import { useLayoutEffect, useRef, type RefObject } from 'react';
import { handoffBackAt, handoffWait } from '../handoff/handoff-spec';
import { handoffStore } from '../handoff/handoff-store';
import { depthTransform, STACK } from './today-deck-layout';
import { transitionCss } from './today-motion-style';

export type CardMotion = {
  depth: number;
  cardsBehind: number;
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
 *
 * Dealt under the panel arriving from sign-in (auth design.md 7.9), the top card is that panel: it stays
 * hidden until the panel lands and then shows without a transition, and the cards behind rise from its box.
 */
export const useCardMotion = (ref: RefObject<HTMLElement | null>, m: CardMotion) => {
  const mounted = useRef(false);
  /** The top card while the panel is still it. */
  const held = useRef(false);
  const { depth, cardsBehind, gone, deal, reduced } = m;
  useLayoutEffect(
    function syncCardStackPosition() {
      const el = ref.current;
      if (el === null) return undefined;
      el.style.transformOrigin = '50% 0';
      el.style.zIndex = String(10 - depth);
      const to = () =>
        at(el, depthTransform(depth), gone || depth > cardsBehind || held.current ? 0 : 1);
      if (mounted.current) {
        to();
        return undefined;
      }
      mounted.current = true;
      el.style.transition = 'none';
      const handoff = deal && !reduced && handoffStore.under();
      if (handoff) at(el, depthTransform(0), 0);
      else if (deal && !reduced)
        at(el, `translateY(${STACK.dealY * 100}%) scale(${STACK.dealScale})`, 0);
      else at(el, depthTransform(reduced ? depth : depth + 1), 0);
      // Reading the box commits the start, so the change below transitions from it.
      el.getBoundingClientRect();
      el.style.transition = transitionCss('card', reduced);
      if (!deal || reduced) {
        to();
        return undefined;
      }
      if (!handoff) {
        const t = setTimeout(to, (STACK.kept - 1 - depth) * STACK.dealStepMs);
        return () => clearTimeout(t);
      }
      if (depth === 0) held.current = true;
      const rise = handoffBackAt(depth);
      if (rise === null) {
        to();
        return undefined;
      }
      const t = setTimeout(to, handoffWait(rise, handoffStore.elapsed()));
      // A resize lands the hand-off at once: a card still waiting to rise goes to its place now.
      const landed = handoffStore.subscribe(() => {
        if (handoffStore.under()) return;
        clearTimeout(t);
        to();
      });
      return () => {
        clearTimeout(t);
        landed();
      };
    },
    [ref, depth, cardsBehind, gone, deal, reduced],
  );

  // The landing: the held top card is shown where it is, in the same frame the panel is hidden.
  useLayoutEffect(
    function revealCardWhenHandoffLands() {
      return handoffStore.subscribe(() => {
        const el = ref.current;
        if (!held.current || el === null || handoffStore.under()) return;
        held.current = false;
        const transition = el.style.transition;
        el.style.transition = 'none';
        el.style.opacity = '1';
        el.getBoundingClientRect();
        el.style.transition = transition;
      });
    },
    [ref],
  );
};
