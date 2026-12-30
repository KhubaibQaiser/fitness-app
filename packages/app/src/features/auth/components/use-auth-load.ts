'use client';

import { useEffect, useRef, useState } from 'react';
import { authFontsReady } from '../auth-platform';
import { AUTH, authLoadPhase, authSkeletonFades } from '../auth-spec';

/**
 * What the panel holds while the screen loads (7.1, O200): null before the first client render (the server
 * draws only the sky, so no layout is shown at the wrong width), then `hold`, `skeleton` or `form`; `leaving`
 * is true for the 240 ms the skeleton fades out over the arriving form, never under reduced motion, where the
 * form simply replaces it (7.10). The screen is ready when its fonts are.
 */
export const useAuthLoad = (reduced: boolean) => {
  const [phase, setPhase] = useState<'hold' | 'skeleton' | 'form' | null>(null);
  const [leaving, setLeaving] = useState(false);
  // Read when the form arrives, not when loading starts: the setting may change in between.
  const reducedNow = useRef(reduced);
  reducedNow.current = reduced;
  useEffect(function waitForFontsAndScheduleAuthReveal() {
    const t0 = Date.now();
    let ready = false;
    let shownAt: number | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = () => {
      clearTimeout(timer);
      const elapsedMs = Date.now() - t0;
      const next = authLoadPhase({ ready, elapsedMs, shownAtMs: shownAt });
      if (next === 'skeleton') shownAt ??= elapsedMs;
      setPhase(next);
      if (next === 'form') {
        if (!authSkeletonFades(shownAt !== null, reducedNow.current)) return;
        setLeaving(true);
        timer = setTimeout(() => setLeaving(false), AUTH.load.crossfadeMs);
        return;
      }
      const wait =
        shownAt === null
          ? AUTH.load.showAfterMs - elapsedMs
          : ready
            ? shownAt + AUTH.load.holdMs - elapsedMs
            : null;
      if (wait !== null) timer = setTimeout(tick, Math.max(0, wait));
    };
    const fonts = authFontsReady();
    let live = true;
    if (fonts === null) ready = true;
    else {
      const done = () => {
        ready = true;
        if (live) tick();
      };
      // A font that cannot load is replaced by the stack's next face: the screen still arrives.
      void fonts.then(done, (cause: unknown) => {
        console.warn('[auth] a font did not load; the fallback face is drawn', { cause });
        done();
      });
    }
    tick();
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, []);
  return { phase, leaving };
};
