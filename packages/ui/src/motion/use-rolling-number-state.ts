'use client';

import { useState } from 'react';
import { nextWash, type WashState } from './change-wash';
import { toRollColumns } from './rolling-number-columns';
import { useReducedMotion } from './use-reduced-motion';

/**
 * Shared by the web and native RollingNumber: what to show, whether it rolls, and `washKey`, which
 * goes up by one each time the value changes under reduced motion (0 means no wash yet).
 */
export const useRollingNumberState = (
  value: number,
  format: (value: number) => string,
  animate: boolean,
) => {
  const reduced = useReducedMotion();
  const text = format(value);
  const [wash, setWash] = useState<WashState>({ text, count: 0 });
  const next = nextWash(wash, text, animate && reduced);
  // Derived from the previous render, React's documented way; it re-renders before committing.
  if (next !== wash) setWash(next);
  return {
    text,
    columns: toRollColumns(text),
    roll: animate && !reduced,
    washKey: next.count,
  };
};
