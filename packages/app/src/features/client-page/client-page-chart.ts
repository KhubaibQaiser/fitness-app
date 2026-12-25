import type { Goal, ProgressSeries } from '@gymos/contracts';
import type { UnitPrefs } from '@gymos/core/units';
import type { GdChartDate, GdChartModel, GdPct } from '@gymos/ui';
import { formatShortDate } from '../../lib/format/dates';
import { CHART_UNITS, weightText } from '../../lib/format/units';
import { dateWords, dayNo, isoOf } from './client-page-view';

export type ChartRange = 'recent' | 'goal' | 'all';

/** The range control's options (shared 9.18): Recent, Goal (only with a goal), All. */
export const CHART_RANGES = [
  { id: 'recent', label: 'Recent' },
  { id: 'goal', label: 'Goal' },
  { id: 'all', label: 'All' },
] as const satisfies readonly { id: ChartRange; label: string }[];

const RECENT = 8;
/** The line is resampled to this many points, evenly in time, so two charts tween point for point (shared 9.18). */
const LINE_POINTS = 32;
/** The goal line shows on Overview when the target is within this many spans of the data (O207 item 9). */
const GOAL_NEAR = 1.2;
const MIN_SPAN = 0.8;

type Weigh = { d: number; w: number };

/** Where the client stands against the plan (Progress, 5.8; client-journey.ts's rules, 0.25 kg; the planned weight held at the target). */
export const journeyEstimate = (g: Goal, latest: number, today: string) => {
  const target = g.targetWeightKg;
  if (target === null) return null;
  const rem = Math.round((target - latest) * 10) / 10;
  const weekly = g.expectedWeeklyDeltaKg;
  if (weekly === 0) return { hold: true as const, rem };
  const reached = rem === 0 || Math.sign(rem) !== Math.sign(weekly);
  const weeks = reached ? 0 : Math.abs(rem / weekly);
  const since = Math.max(0, (dayNo(today) - dayNo(g.startDate)) / 7);
  const raw = g.startWeightKg + weekly * since;
  const planned = weekly < 0 ? Math.max(target, raw) : Math.min(target, raw);
  const diff = Math.round((latest - planned) * Math.sign(weekly) * 10) / 10;
  return {
    hold: false as const,
    rem,
    reached,
    /** The projected day the target is reached, as a day number. */
    projected: dayNo(today) + Math.round(weeks * 7),
    track: diff > 0.25 ? ('ahead' as const) : diff < -0.25 ? ('behind' as const) : ('on' as const),
    planned,
  };
};

/** Every weigh-in, oldest first: check-ins and vitals entries with a weight (the progress series' own axis). */
export const weighInsOf = (s: ProgressSeries): Weigh[] =>
  s.events.flatMap((e) =>
    e.kind !== 'PLAN_PUBLISHED' && e.weightKg !== null ? [{ d: dayNo(e.date), w: e.weightKg }] : [],
  );

/**
 * Overview's chart (design 5.5, shared 9.18 "On the client page"; the prototype's `model()`): the weigh-ins placed in
 * time, the line resampled to 32 points and the goal line when it is near the data. Null under two weigh-ins, where
 * the shared no-data plot is drawn instead. Progress draws its own (`client-page-progress.ts`). Only weight arithmetic.
 * Geometry is in kg; the axis and the words are in the coach's unit (O696), as Progress.
 */
export const clientPageChart = (
  s: ProgressSeries,
  range: ChartRange,
  units: Pick<UnitPrefs, 'weight'>,
): GdChartModel | null => {
  const kg = (n: number) => weightText(n, units);
  const g = s.goal;
  const v = weighInsOf(s);
  const target = g?.targetWeightKg ?? null;
  if (v.length < 2) return null;
  const d0 = g === null ? 0 : dayNo(g.startDate);
  let pts =
    range === 'goal' && g !== null
      ? v.filter((p) => p.d >= d0)
      : range === 'all'
        ? v
        : v.slice(-RECENT);
  if (pts.length < 2) pts = v.slice(-RECENT);
  const a = pts[0];
  const z = pts[pts.length - 1];
  if (a === undefined || z === undefined) throw new Error('clientPageChart: no points');
  const t0 = a.d;
  const t1 = z.d;
  let lo = Math.min(...pts.map((p) => p.w));
  let hi = Math.max(...pts.map((p) => p.w));
  const dataLo = lo;
  const dataHi = hi;
  let goalShown = false;
  if (target !== null) {
    const sp = Math.max(hi - lo, MIN_SPAN);
    if (target >= lo - GOAL_NEAR * sp && target <= hi + GOAL_NEAR * sp) {
      lo = Math.min(lo, target);
      hi = Math.max(hi, target);
      goalShown = true;
    }
  }
  const span = Math.max(hi - lo, MIN_SPAN);
  const X = (d: number) => ((d - t0) / (t1 - t0 || 1)) * 100;
  const Y = (w: number) => 8 + (1 - (w - lo) / span) * 84;
  const weightAt = (d: number) => {
    let i = 1;
    while (i < pts.length - 1 && (pts[i]?.d ?? d) <= d) i += 1;
    const p = pts[i - 1] ?? a;
    const q = pts[i] ?? p;
    const u = q.d === p.d ? 1 : Math.min(1, Math.max(0, (d - p.d) / (q.d - p.d)));
    return p.w + (q.w - p.w) * u;
  };
  const line: GdPct[] = Array.from({ length: LINE_POINTS }, (_, i) => {
    const d = a.d + ((z.d - a.d) * i) / (LINE_POINTS - 1);
    return [X(d), Y(weightAt(d))];
  });
  const dot: GdPct = [X(z.d), Y(z.w)];
  const iso = (d: number) => formatShortDate(isoOf(d), s.today);
  // The first time label starts at the left edge and the last ends at the right (shared 9.18's time labels).
  const dates: GdChartDate[] = pts.map((p, i) => ({
    x: X(p.d),
    text: iso(p.d),
    ...(i === 0
      ? { align: 'start' as const }
      : i === pts.length - 1
        ? { align: 'end' as const }
        : {}),
  }));
  const f = CHART_UNITS[units.weight].perKg;
  const words = (d: number, inSentence = false) => dateWords(isoOf(d), s.today, inSentence);
  return {
    scale: { lo: lo * f, span: span * f, low: lo * f, high: hi * f },
    line,
    dot,
    // Not drawn: parked on the end dot, so a far target never reaches outside the plot.
    goalY: goalShown && target !== null ? Y(target) : dot[1],
    goalOpacity: goalShown ? 1 : 0,
    goalLabel: target === null ? '' : `Goal ${kg(target)}`,
    planned: [dot, dot],
    fromHere: [dot, dot],
    goalDot: dot,
    journey: 0,
    dates,
    name: `${pts.length} weigh-ins from ${words(a.d)} to ${words(z.d, true)}: ${kg(weightAt(a.d))} to ${kg(z.w)}, lowest ${kg(dataLo)}, highest ${kg(dataHi)}.${target === null || g === null ? '' : ` The goal is ${kg(target)}.`}`,
  };
};

/** The caption (shared 9.18): what is drawn. */
export const chartCaption = (range: ChartRange, weighIns: number): string =>
  range === 'goal'
    ? 'Since the goal began'
    : range === 'all'
      ? 'All weigh-ins'
      : `Last ${Math.min(RECENT, weighIns)} weigh-ins`;

/** Weigh-ins on or after the day the goal began: 0 without a goal. */
export const weighInsSinceGoal = (s: ProgressSeries): number => {
  const d0 = s.goal === null ? null : dayNo(s.goal.startDate);
  return d0 === null ? 0 : weighInsOf(s).filter((p) => p.d >= d0).length;
};

/** The range "Goal" draws a line from two weigh-ins since the goal began; before that the option is not offered. */
export const GOAL_RANGE_MIN = 2;

/** The range control's options for this client: hidden under 3 weigh-ins; Goal from two weigh-ins since the goal began. */
export const chartRanges = (weighIns: number, sinceGoal: number) =>
  weighIns < 3 ? [] : CHART_RANGES.filter((r) => r.id !== 'goal' || sinceGoal >= GOAL_RANGE_MIN);
