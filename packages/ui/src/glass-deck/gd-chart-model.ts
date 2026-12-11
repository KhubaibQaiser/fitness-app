import type { GdChartScale } from './gd-chart-maths';

/** A point in the plot's 100 x 100 percent space: `[x, y]`. */
export type GdPct = readonly [number, number];

/** A labelled tick on the x axis: its place in percent, its words, and whether the label starts or ends there. */
export type GdChartDate = { x: number; text: string; align?: 'start' | 'end' };

/**
 * The client page's chart, drawn by the shared weigh-in chart (shared 9.18, "On the client page"): every value in
 * percent of the data layer, so it can be tweened as one set of numbers (10.11). The caller (the page) works it out;
 * the chart only draws it. Layers that are not drawn sit collapsed on the end dot at opacity 0.
 */
export type GdChartModel = {
  /** The y scale (taking in the goal when its line shows) and the fallback labels. */
  scale: GdChartScale;
  /** The line, resampled evenly in time from the first to the last drawn weigh-in (32 points, shared 9.18). */
  line: readonly GdPct[];
  dot: GdPct;
  /** The goal line: its `y`, its opacity (0 when not drawn) and its words ("Goal 70.0 kg"). */
  goalY: number;
  goalOpacity: number;
  goalLabel: string;
  /** Journey's layers (shared 9.18): the planned path, the path from here, the three quarter marks, the goal dot. */
  planned: readonly [GdPct, GdPct];
  fromHere: readonly [GdPct, GdPct];
  marks: readonly [GdPct, GdPct, GdPct];
  goalDot: GdPct;
  /** The Journey layers' opacity. */
  journey: number;
  /** The x axis's date labels at their `x` (O313's labelled ticks, placed in time on this page). */
  dates: readonly GdChartDate[];
  /** The plot's accessible name. */
  name: string;
};

const mix = (a: number, b: number, p: number): number => a + (b - a) * p;
const mixPt = (a: GdPct, b: GdPct, p: number): GdPct => [mix(a[0], b[0], p), mix(a[1], b[1], p)];

/**
 * The chart `p` of the way from `a` to `b` (10.11's tween: every drawn value moves together). Words, dates and the
 * name are `b`'s. A goal line that appears takes `b`'s height at once and fades in; one that goes keeps `a`'s and fades.
 */
export const gdChartModelMix = (a: GdChartModel, b: GdChartModel, p: number): GdChartModel => {
  if (a.line.length !== b.line.length) throw new Error('gdChartModelMix: lines differ in length');
  return {
    ...b,
    scale: {
      lo: mix(a.scale.lo, b.scale.lo, p),
      span: mix(a.scale.span, b.scale.span, p),
      low: b.scale.low,
      high: b.scale.high,
    },
    line: b.line.map((q, i) => mixPt(a.line[i] ?? q, q, p)),
    dot: mixPt(a.dot, b.dot, p),
    goalY: a.goalOpacity === 0 ? b.goalY : b.goalOpacity === 0 ? a.goalY : mix(a.goalY, b.goalY, p),
    goalOpacity: mix(a.goalOpacity, b.goalOpacity, p),
    goalLabel: b.goalOpacity === 0 ? a.goalLabel : b.goalLabel,
    planned: [mixPt(a.planned[0], b.planned[0], p), mixPt(a.planned[1], b.planned[1], p)],
    fromHere: [mixPt(a.fromHere[0], b.fromHere[0], p), mixPt(a.fromHere[1], b.fromHere[1], p)],
    marks: [
      mixPt(a.marks[0], b.marks[0], p),
      mixPt(a.marks[1], b.marks[1], p),
      mixPt(a.marks[2], b.marks[2], p),
    ],
    goalDot: mixPt(a.goalDot, b.goalDot, p),
    journey: mix(a.journey, b.journey, p),
  };
};
