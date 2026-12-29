'use client';

import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from '@gymos/ui';

export const COUNT_MS = 150;

export const countAt = (from: number, to: number, t: number): number =>
  from + (to - from) * (1 - (1 - Math.min(1, Math.max(0, t))) ** 3);

export const usePlanDeckCount = (value: number | null): number | null => {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(value);
  const at = useRef(value);
  useEffect(
    function syncAnimatedPlanCount() {
      const from = at.current;
      if (from === value) return undefined;
      if (reduced || from === null || value === null) {
        at.current = value;
        setShown(value);
        return undefined;
      }
      const start = performance.now();
      let frame = 0;
      const tick = (now: number) => {
        const t = (now - start) / COUNT_MS;
        at.current = countAt(from, value, t);
        setShown(at.current);
        if (t < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
      return () => cancelAnimationFrame(frame);
    },
    [value, reduced],
  );
  return shown;
};
