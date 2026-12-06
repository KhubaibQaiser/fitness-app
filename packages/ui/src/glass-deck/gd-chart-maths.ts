import { hexToRgb, rgbString } from './color-mix';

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

/** Percent coordinates in the 100 x 100 plot: `x = i / (n - 1) x 100`, `y = 8 + (1 - (w - lo) / span) x 84`. */
export const gdChartPoints = (weights: readonly number[]): GdChartPoint[] => {
  const w = gdChartWeights(weights);
  if (w.length < GD_CHART.minPoints)
    throw new Error(`gdChartPoints: needs ${GD_CHART.minPoints} weights, got ${w.length}`);
  if (w.some((v) => !Number.isFinite(v)))
    throw new Error('gdChartPoints: a weight is not a number');
  const lo = Math.min(...w);
  const hi = Math.max(...w);
  const span = Math.max(hi - lo, GD_CHART.minSpanKg);
  return w.map((v, i) => ({
    x: (i / (w.length - 1)) * 100,
    y: GD_CHART.marginPct + (1 - (v - lo) / span) * GD_CHART.usedPct,
  }));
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

const kg = (v: number): string => v.toFixed(1);

/** One accessible name on both screens; the no-data states carry none (their note is read as text). */
export const gdChartName = (weights: readonly number[]): string | null => {
  if (gdChartMode(weights.length) !== 'trend') return null;
  const w = gdChartWeights(weights);
  return `Weight over the last ${w.length} weigh-ins, from ${kg(w[0] ?? 0)} to ${kg(w[w.length - 1] ?? 0)} kilograms`;
};

export const gdChartNote = (mode: Exclude<GdChartMode, 'trend'>): string =>
  mode === 'none' ? 'No weigh-ins yet' : 'One weigh-in so far';

/** The "latest X kg" half of the caption. */
export const gdChartLatest = (weights: readonly number[]): string | null => {
  const last = weights[weights.length - 1];
  return last === undefined ? null : `${kg(last)} kg`;
};

/** The end dot's halo is its colour at this opacity (`--c` mixed 20% with transparent), drawn as a separate disc. */
export const GD_HALO_OPACITY = 0.2;

/** The halo disc's colour (opaque `rgb()`; the caller sets `GD_HALO_OPACITY`). A hex token only; anything else throws. */
export const gdHaloColor = (hex: string): string => rgbString(hexToRgb(hex));
