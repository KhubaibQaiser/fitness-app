import { hexToRgb, isGdVar, rgbString } from './color-mix';

/** The weigh-in chart, Today's subset (shared design.md section 9.18). `gd-chart-maths.test.ts` compares it with the doc. */
export const GD_CHART = {
  /** The most weigh-ins drawn; the chart keeps the latest ones. */
  maxPoints: 8,
  /** Fewer than this is a no-data state. */
  minPoints: 2,
  /** Percent of the plot kept above and below the line, and the height the line may use. */
  marginPct: 8,
  usedPct: 84,
  /** A flat run of weights does not swing across the whole height. */
  minSpanKg: 0.8,
  lineStroke: 1.5,
  baselineStroke: 1,
  areaOpacityTop: 0.12,
  dot: 8,
  halo: 4,
  plotMarginTop: 8,
  plotMarginRight: 4,
  drawMs: 520,
  drawDelayMs: 120,
  /** The clip reaches this far past the plot so the end dot's halo stays inside. */
  clipPad: 12,
  noData: { height: 72, dashOpacity: 0.45, pillPadding: [2, 12], pillHeight: 24 },
  /** Full axes (ruled O313): kg ticks on the left, a date per weigh-in below, inside the old plot box. */
  axes: {
    /** The y label column on the plot box's left: labels right-aligned in the first 32 px, then 8 to the axis. */
    gutter: 40,
    labelWidth: 32,
    /** Under the data plot: tick 4 + gap 2 + label line 16. */
    xAxis: 22,
    tick: 4,
    labelTop: 6,
    labelLine: 16,
    /** Two dates fit when they are at least this far apart. */
    labelGap: 6,
    /** A step is skipped when its ticks would sit closer than this (one 16 px label line + 2). */
    minTickGap: 18,
    steps: [0.1, 0.2, 0.5, 1, 2, 5, 10, 20],
    minTicks: 2,
    maxTicks: 4,
  },
} as const;

export type GdChartMode = 'none' | 'one' | 'trend';

/** 0 weigh-ins: none; 1: one; 2 or more: a trend. */
export const gdChartMode = (count: number): GdChartMode => {
  if (!Number.isInteger(count) || count < 0) throw new Error(`gdChartMode: bad count ${count}`);
  return count === 0 ? 'none' : count < GD_CHART.minPoints ? 'one' : 'trend';
};

/** The weights drawn, oldest first: the latest eight at most. */
export const gdChartWeights = (weights: readonly number[]): number[] =>
  weights.slice(-GD_CHART.maxPoints);

export type GdChartPoint = { x: number; y: number };

/** The drawn weights' low end and span (`span = max(hi - lo, .8)`); throws on too few or a bad weight. */
export const gdChartScale = (weights: readonly number[]): { lo: number; span: number } => {
  const w = gdChartWeights(weights);
  if (w.length < GD_CHART.minPoints)
    throw new Error(`gdChartScale: needs ${GD_CHART.minPoints} weights, got ${w.length}`);
  if (w.some((v) => !Number.isFinite(v))) throw new Error('gdChartScale: a weight is not a number');
  const lo = Math.min(...w);
  return { lo, span: Math.max(Math.max(...w) - lo, GD_CHART.minSpanKg) };
};

/** A weight's `y` in percent of the plot: `8 + (1 - (w - lo) / span) x 84`. */
export const gdChartY = (v: number, lo: number, span: number): number =>
  GD_CHART.marginPct + (1 - (v - lo) / span) * GD_CHART.usedPct;

/** Percent coordinates in the 100 x 100 plot: `x = i / (n - 1) x 100`, `y = 8 + (1 - (w - lo) / span) x 84`. */
export const gdChartPoints = (weights: readonly number[]): GdChartPoint[] => {
  const { lo, span } = gdChartScale(weights);
  const w = gdChartWeights(weights);
  return w.map((v, i) => ({ x: (i / (w.length - 1)) * 100, y: gdChartY(v, lo, span) }));
};

/**
 * The kg ticks for a data plot `height` px tall (ruled O313, shared 9.18): the smallest step from
 * `GD_CHART.axes.steps` whose ticks sit 18 px or more apart and give 2 to 4 multiples of the step between
 * 8 px from the top and 8 px from the bottom. None fits (plots under about 40 px): the lowest and highest weight.
 * One decimal under a 1 kg step, none from 1 kg up.
 */
export const gdChartTicks = (
  weights: readonly number[],
  height: number,
): { values: number[]; decimals: number } => {
  const { lo, span } = gdChartScale(weights);
  const w = gdChartWeights(weights);
  return gdChartTicksFor({ lo, span, low: Math.min(...w), high: Math.max(...w) }, height);
};

/** A y scale: `lo` and `span` place a weight; `low` and `high` are the fallback labels when no step fits. */
export type GdChartScale = { lo: number; span: number; low: number; high: number };

/** `gdChartTicks` for a scale given outright (the client page's chart, whose scale takes in the goal). */
export const gdChartTicksFor = (
  { lo, span, low, high }: GdChartScale,
  height: number,
): { values: number[]; decimals: number } => {
  if (!(height > 0)) throw new Error(`gdChartTicks: bad height ${height}`);
  if (!(span > 0) || !Number.isFinite(lo)) throw new Error('gdChartTicks: bad scale');
  const { steps, minTickGap, minTicks, maxTicks } = GD_CHART.axes;
  const at = (yPct: number) => lo + (1 - (yPct - GD_CHART.marginPct) / GD_CHART.usedPct) * span;
  const edge = (GD_CHART.marginPct / height) * 100;
  const top = at(edge);
  const bottom = at(100 - edge);
  for (const step of steps) {
    if ((step / span) * (GD_CHART.usedPct / 100) * height < minTickGap) continue;
    const values: number[] = [];
    // The epsilon keeps a tick that lands on the edge after float error.
    for (let k = Math.ceil(bottom / step - 1e-9); k * step <= top + 1e-9; k += 1)
      values.push(+(k * step).toFixed(2));
    if (values.length >= minTicks && values.length <= maxTicks)
      return { values, decimals: step < 1 ? 1 : 0 };
  }
  // Two labels that would print the same text collapse to one.
  return { values: low.toFixed(1) === high.toFixed(1) ? [low] : [low, high], decimals: 1 };
};

/**
 * Which date labels show (ruled O313): of two weigh-ins in a row on one date only the later is labelled; then the
 * most labels, spread evenly from the first to the last, whose neighbours are at least `labelGap` px apart. The
 * first and the last always show, even on a plot too narrow for both. `xs` are the points' centres and `widths`
 * the labels' measured widths, in px.
 */
export const gdDateShown = (
  labels: readonly string[],
  xs: readonly number[],
  widths: readonly number[],
): boolean[] => {
  if (labels.length !== xs.length || labels.length !== widths.length)
    throw new Error('gdDateShown: labels, xs and widths differ in length');
  const base = labels.flatMap((l, i) =>
    i === labels.length - 1 || l !== labels[i + 1] ? [i] : [],
  );
  const m = base.length;
  const fits = (keep: readonly number[]) =>
    keep.every((b, k) => {
      const a = keep[k - 1];
      if (a === undefined) return true;
      const right = (xs[a] ?? 0) + (widths[a] ?? 0) / 2;
      const left = (xs[b] ?? 0) - (widths[b] ?? 0) / 2;
      return left - right >= GD_CHART.axes.labelGap;
    });
  const spread = (c: number): number[] =>
    c === 1
      ? base.slice(-1)
      : [
          ...new Set(
            Array.from({ length: c }, (_, j) => {
              const b = base[Math.round((j * (m - 1)) / (c - 1))];
              if (b === undefined) throw new Error('gdDateShown: spread out of range');
              return b;
            }),
          ),
        ];
  let keep = spread(Math.min(m, 2));
  for (let c = m; c > 2; c -= 1) {
    const tryKeep = spread(c);
    if (fits(tryKeep)) {
      keep = tryKeep;
      break;
    }
  }
  return labels.map((_, i) => keep.includes(i));
};

/** Percent points to pixels in a measured plot. */
export const gdChartPixels = (
  points: readonly GdChartPoint[],
  width: number,
  height: number,
): GdChartPoint[] => points.map((p) => ({ x: (p.x / 100) * width, y: (p.y / 100) * height }));

export const gdLinePath = (px: readonly GdChartPoint[]): string =>
  px.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x} ${p.y}`).join(' ');

/** The line closed down to the bottom corners (`L100 100 L0 100 Z`, in pixels). */
export const gdAreaPath = (px: readonly GdChartPoint[], width: number, height: number): string =>
  `${gdLinePath(px)} L${width} ${height} L0 ${height} Z`;

export const gdPolylineLength = (px: readonly GdChartPoint[]): number =>
  px
    .slice(1)
    .reduce((sum, p, i) => sum + Math.hypot(p.x - (px[i]?.x ?? 0), p.y - (px[i]?.y ?? 0)), 0);

/** "Last 2 weigh-ins" to "Last 8 weigh-ins": the caption counts what is drawn. */
export const gdChartCaption = (count: number): string => {
  if (gdChartMode(count) !== 'trend') return 'Weigh-ins';
  return `Last ${Math.min(count, GD_CHART.maxPoints)} weigh-ins`;
};

export type GdChartUnits = { label: string; spoken: string; perKg: number };

export const GD_CHART_KG: GdChartUnits = { label: 'kg', spoken: 'kilograms', perKg: 1 };

const shown = (kg: number, units: GdChartUnits): string =>
  (Math.round(kg * units.perKg * 10) / 10).toFixed(1);

/** A weigh-in for the chart: its weight and its date as the axis prints it ("4 Nov", the caller formats it). */
export type GdWeighIn = { kg: number; date: string };

/** One accessible name on both screens, with the first and last dates; the no-data states carry none. */
export const gdChartName = (
  weighIns: readonly GdWeighIn[],
  units: GdChartUnits = GD_CHART_KG,
): string | null => {
  if (gdChartMode(weighIns.length) !== 'trend') return null;
  const w = weighIns.slice(-GD_CHART.maxPoints);
  const first = w[0];
  const last = w[w.length - 1];
  if (first === undefined || last === undefined) throw new Error('gdChartName: no weigh-ins');
  return `Weight over the last ${w.length} weigh-ins, ${first.date} to ${last.date}: ${shown(first.kg, units)} to ${shown(last.kg, units)} ${units.spoken}`;
};

export const gdChartNote = (mode: Exclude<GdChartMode, 'trend'>): string =>
  mode === 'none' ? 'No weigh-ins yet' : 'One weigh-in so far';

/** The "latest X kg" half of the caption. */
export const gdChartLatest = (
  weighIns: readonly GdWeighIn[],
  units: GdChartUnits = GD_CHART_KG,
): string | null => {
  const last = weighIns[weighIns.length - 1];
  return last === undefined ? null : `${shown(last.kg, units)} ${units.label}`;
};

/** The end dot's halo is its colour at this opacity (`--c` mixed 20% with transparent), drawn as a separate disc. */
export const GD_HALO_OPACITY = 0.2;

/** The goal line's dash colour is `ink-2` at 60% (shared 9.18); its label keeps full `ink-2`. */
export const GD_GOAL_LINE_MIX = 0.6;

/** The ring round the check-in in hand is `lens` at 18% (client page 5.8, `.qsel i`). */
export const GD_LENS_RING_MIX = 0.18;

/**
 * The halo disc's colour (opaque `rgb()`; the caller sets `GD_HALO_OPACITY`). A hex token or a `var(--gd-…)`, which
 * is already the kind's opaque colour; anything else throws.
 */
export const gdHaloColor = (color: string): string =>
  isGdVar(color) ? color : rgbString(hexToRgb(color));
