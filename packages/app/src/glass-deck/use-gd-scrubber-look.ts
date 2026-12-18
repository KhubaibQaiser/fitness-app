'use client';

import { useGdColors, useReducedMotion } from '@gymos/ui';

/** The colours and the motion setting the scrubber draws with. */
export const useGdScrubberLook = () => ({
  c: useGdColors(),
  reduced: useReducedMotion(),
});
