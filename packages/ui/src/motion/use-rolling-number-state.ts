'use client';

import { useEffect, useRef } from 'react';
import { toRollColumns } from './rolling-number-columns';
import { useReducedMotion } from './use-reduced-motion';

/** Shared by the web and native RollingNumber: what to show, and whether it rolls or washes. */
export const useRollingNumberState = (
  value: number,
  format: (value: number) => string,
  animate: boolean,
) => {
  const reduced = useReducedMotion();
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
  }, []);
  const text = format(value);
  return {
    text,
    columns: toRollColumns(text),
    roll: animate && !reduced,
    // Never on the first render: the wash marks a change, not an arrival.
    wash: animate && reduced && mounted.current,
  };
};
