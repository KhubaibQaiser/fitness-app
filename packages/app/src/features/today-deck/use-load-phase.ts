'use client';

import { useEffect, useRef, useState } from 'react';

/** Loading hand-over (Today 4.1, O200): show the skeleton after 150 ms, no minimum once shown (owner, 2026-12-12), give up after 10 s. */
export const LOAD = { showAfterMs: 150, minShowMs: 0, fadeMs: 240, timeoutMs: 10_000 } as const;

export type LoadPhase = 'waiting' | 'skeleton' | 'ready' | 'timedOut';

/**
 * `hasData`: data has arrived. Returns the phase and whether the skeleton is still fading out over the
 * entrance. `attempt` restarts the clock (Try again).
 */
export const useLoadPhase = (hasData: boolean, attempt: number) => {
  const [phase, setPhase] = useState<LoadPhase>(hasData ? 'ready' : 'waiting');
  const [fading, setFading] = useState(false);
  const shownAt = useRef(0);

  useEffect(
    function scheduleLoadingTimers() {
      if (hasData) return undefined;
      setPhase('waiting');
      const show = setTimeout(() => {
        shownAt.current = Date.now();
        setPhase('skeleton');
      }, LOAD.showAfterMs);
      const give = setTimeout(() => setPhase('timedOut'), LOAD.timeoutMs);
      return () => {
        clearTimeout(show);
        clearTimeout(give);
      };
    },
    [hasData, attempt],
  );

  useEffect(
    function revealDataWhenReady() {
      if (!hasData) return undefined;
      if (phase !== 'skeleton') {
        setPhase('ready');
        return undefined;
      }
      const wait = Math.max(0, shownAt.current + LOAD.minShowMs - Date.now());
      const t = setTimeout(() => {
        setFading(true);
        setPhase('ready');
      }, wait);
      return () => clearTimeout(t);
    },
    [hasData, phase],
  );

  useEffect(
    function clearSkeletonFade() {
      if (!fading) return undefined;
      const t = setTimeout(() => setFading(false), LOAD.fadeMs);
      return () => clearTimeout(t);
    },
    [fading],
  );

  return { phase, fading };
};
