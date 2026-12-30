'use client';

import { useLayoutEffect, useRef } from 'react';
import { GD_MS, gdSpringEasing } from '@gymos/ui';

const LAYOUT_MS = 492;
const RISE_PX = 12;
const STAGGER_MS = 40;

/**
 * Account's entrance (design.md 7.1, shared 10.11 "rise"): once the account has loaded (or failed), the pane's
 * visible blocks rise 12 px and fade in on the layout spring, 40 ms apart, one Web Animation each. Reduced
 * motion: a 120 ms fade, no rise (7.9). It plays once per visit. `pane` is the glass pane's wrapper.
 */
export const useAccountMotion = ({ ready, reduced }: { ready: boolean; reduced: boolean }) => {
  const pane = useRef<HTMLElement>(null);
  const shown = useRef(false);
  useLayoutEffect(function playAccountEntrance() {
    if (!ready || shown.current || pane.current === null) return;
    shown.current = true;
    Array.from(pane.current.firstElementChild?.children ?? [])
      .filter((c): c is HTMLElement => c instanceof HTMLElement && c.getClientRects().length > 0)
      .forEach((el, i) =>
        el.animate(
          reduced
            ? [{ opacity: 0 }, { opacity: 1 }]
            : [
                { opacity: 0, transform: `translateY(${RISE_PX}px)` },
                { opacity: 1, transform: 'none' },
              ],
          reduced
            ? { duration: GD_MS.reduced, easing: 'linear' }
            : {
                duration: LAYOUT_MS,
                delay: i * STAGGER_MS,
                easing: gdSpringEasing('layout'),
                fill: 'backwards',
              },
        ),
      );
  });
  return { pane };
};
