import { useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';
import {
  GD_CHART,
  gdChartScale,
  gdChartTicks,
  gdChartY,
  gdDateShown,
  type GdWeighIn,
} from './gd-chart-maths';

/**
 * The axes of a measured data layer (shared 9.18, ruled O313): the kg ticks at their `y` in px, and a date per
 * weigh-in at its `x` in px with whether it shows. Each date label reports its width once laid out; until every
 * width is known no date shows, so the thinning never guesses a width.
 */
export const useGdChartAxes = (weighIns: readonly GdWeighIn[], width: number, height: number) => {
  const drawn = weighIns.slice(-GD_CHART.maxPoints);
  const n = drawn.length;
  const kgs = drawn.map((w) => w.kg);
  const labels = drawn.map((w) => w.date);
  const [widths, setWidths] = useState<readonly (number | undefined)[]>([]);
  const { lo, span } = gdChartScale(kgs);
  const { values, decimals } = gdChartTicks(kgs, height);
  const ticks = values.map((v) => ({
    text: v.toFixed(decimals),
    y: (gdChartY(v, lo, span) / 100) * height,
  }));
  const xs = labels.map((_, i) => (i / (n - 1)) * width);
  const known = widths.slice(0, n);
  const measured = known.length === n && known.every((w) => w !== undefined);
  const shown = measured ? gdDateShown(labels, xs, known) : labels.map(() => false);
  const onDateLayout =
    (i: number) =>
    ({ nativeEvent: { layout } }: LayoutChangeEvent) =>
      setWidths((prev) => {
        if (prev[i] === layout.width) return prev;
        const next = [...prev];
        next[i] = layout.width;
        return next;
      });
  return {
    ticks,
    dates: labels.map((text, i) => ({ text, x: xs[i] ?? 0, shown: shown[i] === true })),
    onDateLayout,
  };
};
