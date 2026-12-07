'use client';

import { useEffect, useMemo, useState } from 'react';
import { GLASS_DECK_COLORS, useGlassDeckMode, useReducedMotion } from '@gymos/ui';
import { HANDOFF, handoffWait } from '../handoff/handoff-spec';
import { handoffStore } from '../handoff/handoff-store';
import { shortCard } from './today-deck-layout';

/** The arriving face's look, and its chart: it becomes the front card 200 ms into the hand-off (7.9). */
export const useTodayHandoffFace = (height: number) => {
  const mode = useGlassDeckMode();
  const [drawn, setDrawn] = useState(false);
  useEffect(() => {
    const timer = setTimeout(
      () => setDrawn(true),
      handoffWait(HANDOFF.chartAt, handoffStore.elapsed()),
    );
    return () => clearTimeout(timer);
  }, []);
  const short = useMemo(
    () => shortCard(height === 0 ? Number.POSITIVE_INFINITY : height),
    [height],
  );
  return { mode, c: GLASS_DECK_COLORS[mode], reduced: useReducedMotion(), drawn, short };
};
