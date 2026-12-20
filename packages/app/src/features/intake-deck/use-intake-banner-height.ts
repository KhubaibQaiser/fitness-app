'use client';

import { useLayoutEffect, useRef } from 'react';
import { gdSpringEasing, useReducedMotion } from '@gymos/ui';

const LAYOUT_MS = 492;

/**
 * The banner block's height runs from old to new on the layout spring when a banner comes or goes (design 7.7),
 * with the Web Animations API; under reduced motion it cuts (shared 10.6).
 */
export const useIntakeBannerHeight = (key: string) => {
  const ref = useRef<HTMLElement | null>(null);
  const was = useRef<number | null>(null);
  const reduced = useReducedMotion();
  useLayoutEffect(() => {
    const el = ref.current;
    if (el === null) return;
    const now = el.getBoundingClientRect().height;
    const before = was.current;
    was.current = now;
    if (before === null || before === now || reduced) return;
    el.animate([{ height: `${before}px` }, { height: `${now}px` }], {
      duration: LAYOUT_MS,
      easing: gdSpringEasing('layout'),
    });
  }, [key, reduced]);
  return ref;
};
