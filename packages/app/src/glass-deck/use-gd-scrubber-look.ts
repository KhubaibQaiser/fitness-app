'use client';

import { GLASS_DECK_COLORS, useGlassDeckMode, useReducedMotion } from '@gymos/ui';

/** The colours of the current mode and the motion setting the scrubber draws with. */
export const useGdScrubberLook = () => ({
  c: GLASS_DECK_COLORS[useGlassDeckMode()],
  reduced: useReducedMotion(),
});
