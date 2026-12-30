'use client';

import { useEffect, useRef, useState } from 'react';
import { HANDOFF, handoffDataLate } from './handoff-spec';
import { handoffStore } from './handoff-store';
import { useHandoff } from './use-handoff';

/**
 * Today's data during a hand-off (O200). Data that arrives too late for the panel to become the card is held:
 * the panel lands as the skeleton, the skeleton has its 400 ms, and only then does Today get its data.
 * Returns whether Today may use the data it has.
 */
export const useHandoffDataHold = (hasData: boolean): boolean => {
  const h = useHandoff();
  // Decided once, in the render the data arrives in, so no render sees late data unheld.
  const late = useRef<boolean | null>(null);
  if (hasData && late.current === null)
    late.current = h.phase === 'flying' && handoffDataLate(handoffStore.elapsed());
  if (!hasData) late.current = null;
  const [released, setReleased] = useState(false);
  const holding = late.current === true && !released;
  const landed = h.phase === 'idle';
  useEffect(
    function scheduleHandoffDataRelease() {
      if (!holding || !landed) return undefined;
      const timer = setTimeout(() => setReleased(true), HANDOFF.skeletonMinMs);
      return () => clearTimeout(timer);
    },
    [holding, landed],
  );
  return hasData && !holding;
};
