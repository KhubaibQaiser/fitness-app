'use client';

import { useLayoutEffect, useRef } from 'react';
import { gdSpringEasing, useReducedMotion } from '@gymos/ui';
import { GUIDE_LAYOUT_MS } from './guide-motion';
import { useElementRef } from './use-element-ref';

const RISE_PX = 6;

export const useRiseOnChange = (key: string) => {
  const reduced = useReducedMotion();
  const [element, attach] = useElementRef();
  const shown = useRef(key);
  useLayoutEffect(
    function animateOnChange() {
      if (shown.current === key) return;
      shown.current = key;
      if (reduced) return;
      element.current?.animate(
        [
          { opacity: 0, transform: `translateY(${RISE_PX}px)` },
          { opacity: 1, transform: 'none' },
        ],
        { duration: GUIDE_LAYOUT_MS, easing: gdSpringEasing('layout') },
      );
    },
    [element, key, reduced],
  );
  return attach;
};
