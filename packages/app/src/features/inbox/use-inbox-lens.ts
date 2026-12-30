'use client';

import { useState } from 'react';
import { gdSpringEasing } from '@gymos/ui';

const origin = { top: 0, height: 0 };

/**
 * The lens's place and transition (design.md 5.8, shared 9.16): it travels (transform and height over 390 ms on
 * the control spring) only from a place it already showed at; a first appearance cuts and fades over 240 ms.
 * Reduced motion: cuts, fades over 120 ms.
 */
export const useInboxLens = (box: { top: number; height: number } | null, reduced: boolean) => {
  const [last, setLast] = useState({ on: false, at: origin, travels: false });
  const on = box !== null;
  const at = box ?? last.at;
  const moved = at.top !== last.at.top || at.height !== last.at.height;
  const changed = on !== last.on || moved;
  const travels = changed ? on && last.on : last.travels;
  if (changed) setLast({ on, at, travels });
  const spring = gdSpringEasing('control');
  return {
    on,
    top: at.top,
    height: at.height,
    transition:
      travels && !reduced
        ? `transform 390ms ${spring}, height 390ms ${spring}, opacity 240ms`
        : `opacity ${reduced ? 120 : 240}ms`,
  };
};
