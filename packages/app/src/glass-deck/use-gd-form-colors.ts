'use client';

import { GLASS_DECK_COLORS, GLASS_TINTS, useGlassDeckMode, useReducedMotion } from '@gymos/ui';

/** The colours of the current mode that the form parts draw with (`field` is the focused well's fill), and the motion setting. */
export const useGdFormColors = () => {
  const mode = useGlassDeckMode();
  return {
    mode,
    c: GLASS_DECK_COLORS[mode],
    fieldFill: GLASS_TINTS[mode].field,
    reduced: useReducedMotion(),
  };
};
