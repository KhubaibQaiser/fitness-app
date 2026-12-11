'use client';

import { useEffect, useRef, useState } from 'react';

/** Loading hand-over (Today 4.1, O200): show the skeleton after 150 ms, keep it 400 ms, give up after 10 s. */
export const LOAD = { showAfterMs: 150, minShowMs: 400, fadeMs: 240, timeoutMs: 10_000 } as const;

export type LoadPhase = 'waiting' | 'skeleton' | 'ready' | 'timedOut';

/**
 * `hasData`: data has arrived. `instant`: the skeleton shows from the first frame (the route's waiting shape). Returns the phase and whether the skeleton is still fading out over the
 * entrance. `attempt` restarts the clock (Try again).
 */
export const useLoadPhase = (hasData: boolean, attempt: number, instant = false) => {
  const [phase, setPhase] = useState<LoadPhase>(
    hasData ? 'ready' : instant ? 'skeleton' : 'waiting',
  );
  const [fading, setFading] = useState(false);
  const shownAt = useRef(0);

  useEffect(() => {
    // The route's own waiting shape (`loading.tsx`) draws the skeleton from its first frame and never times out:
    // the page it stands in for replaces it.
    if (hasData || instant) return undefined;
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
  }, [hasData, attempt, instant]);

  useEffect(() => {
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
  }, [hasData, phase]);

  useEffect(() => {
    if (!fading) return undefined;
    const t = setTimeout(() => setFading(false), LOAD.fadeMs);
    return () => clearTimeout(t);
  }, [fading]);

  return { phase, fading };
};
