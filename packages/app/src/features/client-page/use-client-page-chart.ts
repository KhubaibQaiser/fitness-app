'use client';

import { useMemo, useState } from 'react';
import type { ProgressSeries } from '@gymos/contracts';
import type { UnitPrefs } from '@gymos/core/units';
import {
  CHART_RANGES,
  chartCaption,
  chartRanges,
  clientPageChart,
  GOAL_RANGE_MIN,
  weighInsOf,
  weighInsSinceGoal,
  type ChartRange,
} from './client-page-chart';
import { useClientPageTween } from './use-client-page-tween';

/**
 * The page's chart (design 5.5, shared 9.18 and 10.11): the range, the model for the section and range, and the model
 * as drawn, which tweens from the old to the new on the layout spring (492 ms, sampled per frame) when the range
 * changes; a fresh chart (first show, another client) draws in instead. Reduced motion: no tween.
 */
export const useClientPageChart = (
  series: ProgressSeries,
  { weight }: Pick<UnitPrefs, 'weight'>,
  reduced: boolean,
  say: (words: string) => void,
) => {
  const [picked, setRange] = useState<ChartRange>('recent');
  const sinceGoal = weighInsSinceGoal(series);
  // Goal is drawn from two weigh-ins since the goal began: before that the page is on Recent, caption and name too.
  const range: ChartRange = picked === 'goal' && sinceGoal < GOAL_RANGE_MIN ? 'recent' : picked;
  const target = useMemo(() => clientPageChart(series, range, { weight }), [series, range, weight]);
  const model = useClientPageTween(target, reduced);
  const weighIns = weighInsOf(series).length;
  const caption = chartCaption(range, weighIns);
  return {
    model,
    caption,
    ranges: chartRanges(weighIns, sinceGoal),
    range,
    onRange: (id: string) => {
      const option = CHART_RANGES.find((candidate) => candidate.id === id);
      if (option === undefined) return;
      setRange(option.id);
      say(`${chartCaption(option.id, weighIns)}.`);
    },
  };
};
