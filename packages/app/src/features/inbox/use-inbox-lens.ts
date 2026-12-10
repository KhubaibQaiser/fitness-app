'use client';

import { useRef } from 'react';
import { gdSpringEasing } from '@gymos/ui';

/**
 * The lens's place and transition (design.md 5.8, shared 9.16): it travels (transform and height over 390 ms on
 * the control spring) only from a place it already showed at; a first appearance cuts and fades over 240 ms.
 * Reduced motion: cuts, fades over 120 ms.
 */
export const useInboxLens = (box: { top: number; height: number } | null, reduced: boolean) => {
  const last = useRef<{ top: number; height: number } | null>(null);
  const wasOn = useRef(false);
  const travels = box !== null && wasOn.current && !reduced;
  wasOn.current = box !== null;
  if (box !== null) last.current = box;
  const at = box ?? last.current ?? { top: 0, height: 0 };
  const spring = gdSpringEasing('control');
  return {
    on: box !== null,
    top: at.top,
    height: at.height,
    transition: travels
      ? `transform 390ms ${spring}, height 390ms ${spring}, opacity 240ms`
      : `opacity ${reduced ? 120 : 240}ms`,
  };
};
