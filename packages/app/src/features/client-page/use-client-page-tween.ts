'use client';

import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { gdChartModelMix, gdSpringCurve, type GdChartModel } from '@gymos/ui';

/** The layout spring's position at `t` (0 to 1 of its settle time), read from its 41 samples (10.1). */
const springAt = (t: number): number => {
  const pts = gdSpringCurve('layout').points;
  const f = Math.min(1, Math.max(0, t)) * (pts.length - 1);
  const i = Math.floor(f);
  const a = pts[i] ?? 1;
  return a + ((pts[i + 1] ?? a) - a) * (f - i);
};

const sameItems = (
  a: readonly unknown[] | undefined,
  b: readonly unknown[] | undefined,
): boolean => {
  if (a === undefined || b === undefined) return false;
  return a.length === b.length && a.every((v, i) => Object.is(v, b[i]));
};

/**
 * A chart model as drawn (shared 10.11): it tweens from the old model to the new on the layout spring (492 ms,
 * sampled per frame) when the model changes; a fresh chart takes the new one at once. Reduced motion: no tween.
 * `target` is compared by reference, so callers memo it: a new model only when its inputs change, and no frames
 * run between changes (review of #534, finding 3). With `drawn`, a list of what the chart shows, only a change in one
 * of its items tweens; a new model under the same items (Progress's plot width placing "Today") is taken at once
 * (review of #537, findings 10 and 6).
 */
export const useClientPageTween = (
  target: GdChartModel | null,
  reduced: boolean,
  drawn?: readonly unknown[],
): GdChartModel | null => {
  const [shown, setShown] = useState<GdChartModel | null>(target);
  const from = useRef<GdChartModel | null>(target);
  const drawnWas = useRef(drawn);
  const readDrawn = useEffectEvent(() => drawn);
  useEffect(
    function animateChartTween() {
      const drawn = readDrawn();
      const start = from.current;
      const same = sameItems(drawnWas.current, drawn);
      drawnWas.current = drawn;
      if (
        target === null ||
        start === null ||
        reduced ||
        same ||
        start.line.length !== target.line.length
      ) {
        from.current = target;
        setShown(target);
        return undefined;
      }
      const dur = gdSpringCurve('layout').durationMs;
      const t0 = performance.now();
      let frame = 0;
      const step = (now: number) => {
        const t = (now - t0) / dur;
        const m = gdChartModelMix(start, target, springAt(t));
        from.current = m;
        setShown(m);
        if (t < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
      return () => cancelAnimationFrame(frame);
    },
    [target, reduced],
  );
  return target === null ? null : (shown ?? target);
};
