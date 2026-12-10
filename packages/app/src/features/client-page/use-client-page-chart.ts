'use client';

import { useEffect, useRef, useState } from 'react';
import type { ProgressSeries } from '@gymos/contracts';
import { gdChartModelMix, gdSpringCurve, type GdChartModel } from '@gymos/ui';
import {
  chartCaption,
  chartLegend,
  chartRanges,
  clientPageChart,
  GOAL_RANGE_MIN,
  weighInsOf,
  weighInsSinceGoal,
  type ChartRange,
  type ChartSection,
} from './client-page-chart';

/** The layout spring's position at `t` (0 to 1 of its settle time), read from its 41 samples (10.1). */
const springAt = (t: number): number => {
  const pts = gdSpringCurve('layout').points;
  const f = Math.min(1, Math.max(0, t)) * (pts.length - 1);
  const i = Math.floor(f);
  const a = pts[i] ?? 1;
  return a + ((pts[i + 1] ?? a) - a) * (f - i);
};

/**
 * The page's chart (design 5.5, shared 9.18 and 10.11): the range, the model for the section and range, and the model
 * as drawn, which tweens from the old to the new on the layout spring (492 ms, sampled per frame) when the range or
 * the section changes; a fresh chart (first show, another client) draws in instead. Reduced motion: no tween.
 */
export const useClientPageChart = (
  series: ProgressSeries,
  section: ChartSection,
  reduced: boolean,
  say: (words: string) => void,
) => {
  const [picked, setRange] = useState<ChartRange>('recent');
  const sinceGoal = weighInsSinceGoal(series);
  // Goal is drawn from two weigh-ins since the goal began: before that the page is on Recent, caption and name too.
  const range: ChartRange = picked === 'goal' && sinceGoal < GOAL_RANGE_MIN ? 'recent' : picked;
  const target = clientPageChart(series, section, range);
  const key = target === null ? '' : JSON.stringify(target);
  const [shown, setShown] = useState<GdChartModel | null>(target);
  const from = useRef<GdChartModel | null>(target);
  useEffect(() => {
    const start = from.current;
    if (target === null || start === null || reduced) {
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
  }, [key, reduced]);
  const weighIns = weighInsOf(series).length;
  const caption = chartCaption(section, range, weighIns);
  return {
    model: target === null ? null : (shown ?? target),
    caption,
    ranges: chartRanges(section, weighIns, sinceGoal),
    range,
    legend: chartLegend(series, section),
    onRange: (id: string) => {
      setRange(id as ChartRange);
      say(`${chartCaption(section, id as ChartRange, weighIns)}.`);
    },
  };
};
