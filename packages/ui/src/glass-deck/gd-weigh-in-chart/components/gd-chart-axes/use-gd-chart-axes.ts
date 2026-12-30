import { useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';
import { gdChartTicksFor, gdChartY, gdDateShown, type GdChartScale } from '../../../gd-chart-maths';
import type { GdChartDate } from '../../../gd-chart-model';

/**
 * The axes of a measured data layer (shared 9.18, ruled O313): the kg ticks at their `y` in px, and a date label
 * at each `x` (percent of the width) with whether it shows. Each date label reports its width once laid out; until
 * every width is known no date shows, so the thinning never guesses a width.
 */
export const useGdChartAxes = (
  scale: GdChartScale,
  dates: readonly GdChartDate[],
  width: number,
  height: number,
) => {
  const n = dates.length;
  const labels = dates.map((d) => d.text);
  const [widths, setWidths] = useState<readonly (number | undefined)[]>([]);
  const { values, decimals } = gdChartTicksFor(scale, height);
  const ticks = values.map((v) => ({
    text: v.toFixed(decimals),
    y: (gdChartY(v, scale.lo, scale.span) / 100) * height,
  }));
  const xs = dates.map((d) => (d.x / 100) * width);
  const known = widths.slice(0, n);
  const measured = known.length === n && known.every((w) => w !== undefined);
  // The thinning compares the labels' centres: a label that starts or ends at its tick is centred off it.
  const centres = xs.map((x, i) => {
    const half = (known[i] ?? 0) / 2;
    const align = dates[i]?.align;
    return align === 'start' ? x + half : align === 'end' ? x - half : x;
  });
  const shown = measured ? gdDateShown(labels, centres, known) : labels.map(() => false);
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
    dates: labels.map((text, i) => ({
      text,
      x: xs[i] ?? 0,
      align: dates[i]?.align,
      shown: shown[i] === true,
    })),
    onDateLayout,
  };
};
