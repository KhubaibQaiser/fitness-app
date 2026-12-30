'use client';

import { useLayoutEffect, useRef } from 'react';
import type { TamaguiElement } from 'tamagui';
import { gdSpringCurve, gdSpringEasing } from '@gymos/ui';

export const useMealInstructionsSlot = (shows: string, reduced: boolean) => {
  const box = useRef<TamaguiElement>(null);
  const last = useRef<number | null>(null);
  useLayoutEffect(
    function animateSlotHeight() {
      const el = box.current;
      if (!(el instanceof HTMLElement)) return;
      const from = last.current;
      const to = el.offsetHeight;
      last.current = to;
      if (from === null || from === to || reduced) return;
      el.animate([{ height: `${from}px` }, { height: `${to}px` }], {
        duration: gdSpringCurve('layout').durationMs,
        easing: gdSpringEasing('layout'),
      });
    },
    [shows, reduced],
  );
  return box;
};
