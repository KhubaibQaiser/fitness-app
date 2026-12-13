'use client';

import { useGdColors, useReducedMotion } from '@gymos/ui';
import { useGdLeaving } from './gd-leaving-context';

/** The colours the form parts draw with (`fieldFill` is the focused well's fill), the motion setting, and whether this is the leaving copy of an exchange. */
export const useGdFormColors = () => {
  const c = useGdColors();
  return {
    c,
    fieldFill: c.field,
    reduced: useReducedMotion(),
    leaving: useGdLeaving(),
  };
};
