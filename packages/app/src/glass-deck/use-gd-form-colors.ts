'use client';

import { GLASS_DECK_COLORS, GLASS_TINTS, useGlassDeckMode, useReducedMotion } from '@gymos/ui';
import { useGdLeaving } from './gd-leaving-context';

/** The colours of the current mode that the form parts draw with (`field` is the focused well's fill), the motion setting, and whether this is the leaving copy of an exchange. */
export const useGdFormColors = () => {
  const mode = useGlassDeckMode();
  return {
    mode,
    c: GLASS_DECK_COLORS[mode],
    fieldFill: GLASS_TINTS[mode].field,
    reduced: useReducedMotion(),
    leaving: useGdLeaving(),
  };
};
