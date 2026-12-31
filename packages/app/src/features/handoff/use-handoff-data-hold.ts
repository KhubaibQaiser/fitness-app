'use client';

import { useEffect, useLayoutEffect, useState } from 'react';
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
  const [late, setLate] = useState<boolean | null>(null);
  if (!hasData && late !== null) setLate(null);
  const flying = h.phase === 'flying';
  useLayoutEffect(
    function classifyCommittedHandoffData() {
      if (hasData && late === null) setLate(flying && handoffDataLate(handoffStore.elapsed()));
    },
    [flying, hasData, late],
  );
  const [released, setReleased] = useState(false);
  // A new answer waits until the commit checks the animation clock, before it can draw a late card.
  const holding = (late ?? flying) && !released;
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
