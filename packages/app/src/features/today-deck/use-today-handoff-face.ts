'use client';

import { useEffect, useMemo, useState } from 'react';
import { useGdColors, useReducedMotion } from '@gymos/ui';
import { HANDOFF, handoffWait } from '../handoff/handoff-spec';
import { handoffStore } from '../handoff/handoff-store';
import { shortCard } from './today-deck-layout';

/** The arriving face's look, and its chart: it becomes the front card 200 ms into the hand-off (7.9). */
export const useTodayHandoffFace = (height: number) => {
  const c = useGdColors();
  const [drawn, setDrawn] = useState(false);
  useEffect(function startHandoffChartAtCue() {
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
  return { c, reduced: useReducedMotion(), drawn, short };
};
