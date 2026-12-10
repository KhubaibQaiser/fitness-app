import type { Goal, ProgressSeries } from '@gymos/contracts';
import type { GdChartDate, GdChartModel, GdPct } from '@gymos/ui';
import { formatShortDate } from '../../lib/format/dates';
import { dateWords, dayNo, isoOf } from './client-page-view';

export type ChartRange = 'recent' | 'goal' | 'all';
export type ChartSection = 'overview' | 'journey';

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
/** Journey's "Today" label shows only when today falls between these shares of the width (shared 9.18). */
const TODAY_FROM = 20;
const TODAY_TO = 58;
const QUARTERS = [0.25, 0.5, 0.75] as const;

type Weigh = { d: number; w: number };
const kg = (n: number) => `${n.toFixed(1)} kg`;

/** Where the client stands against the plan (client-journey.ts's rules, 0.25 kg; the planned weight held at the target). */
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
 * The client page's chart (design 5.5, shared 9.18 "On the client page"; the prototype's `model()`): the weigh-ins
 * placed in time, the line resampled to 32 points, the goal line (Overview: only near the data), and on Journey with a
 * weekly pace the planned path, the path from here, the quarter marks and the goal dot. Null where the shared no-data
 * plot is drawn instead: no weigh-in, or one weigh-in outside Journey's path. Only weight arithmetic, no nutrition.
 */
export const clientPageChart = (
  s: ProgressSeries,
  section: ChartSection,
  range: ChartRange,
): GdChartModel | null => {
  const g = s.goal;
  const v = weighInsOf(s);
  const target = g?.targetWeightKg ?? null;
  const jr =
    section === 'journey' && g !== null && target !== null && g.expectedWeeklyDeltaKg !== 0;
  if (v.length === 0 || (!jr && v.length < 2)) return null;
  const today = dayNo(s.today);
  const d0 = g === null ? 0 : dayNo(g.startDate);
  let pts =
    (jr || range === 'goal') && g !== null
      ? v.filter((p) => p.d >= d0)
      : range === 'all'
        ? v
        : v.slice(-RECENT);
  if (pts.length < 2 && !jr) pts = v.slice(-RECENT);
  // Journey with no weigh-in since the goal began starts from the goal's own start weight.
  if (pts.length === 0 && g !== null) pts = [{ d: d0, w: g.startWeightKg }];
  const a = pts[0];
  const z = pts[pts.length - 1];
  if (a === undefined || z === undefined) throw new Error('clientPageChart: no points');
  let t0 = a.d;
  let t1 = z.d;
  let lo = Math.min(...pts.map((p) => p.w));
  let hi = Math.max(...pts.map((p) => p.w));
  const weighedSince = v.some((p) => p.d >= d0);
  const dataLo = lo;
  const dataHi = hi;
  let goalShown = false;
  let dEnd = 0;
  let dProj = 0;
  if (jr) {
    const weekly = g.expectedWeeklyDeltaKg;
    const e = journeyEstimate(g, z.w, s.today);
    dEnd = d0 + (Math.abs((target - g.startWeightKg) / weekly) * 7 || 0);
    dProj = e === null || e.hold || e.reached ? z.d : e.projected;
    t0 = d0;
    t1 = Math.max(dEnd, dProj, today + 7);
    lo = Math.min(lo, target, g.startWeightKg);
    hi = Math.max(hi, target, g.startWeightKg);
    goalShown = true;
  } else if (target !== null) {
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
    while (i < pts.length - 1 && (pts[i]?.d ?? d) < d) i += 1;
    const p = pts[i - 1] ?? a;
    const q = pts[i] ?? p;
    const u = q.d === p.d ? 0 : Math.min(1, Math.max(0, (d - p.d) / (q.d - p.d)));
    return p.w + (q.w - p.w) * u;
  };
  const line: GdPct[] = Array.from({ length: LINE_POINTS }, (_, i) => {
    const d = a.d + ((z.d - a.d) * i) / (LINE_POINTS - 1);
    return [X(d), Y(pts.length > 1 ? weightAt(d) : a.w)];
  });
  const dot: GdPct = [X(z.d), Y(z.w)];
  const start: GdPct = jr ? [X(d0), Y(g.startWeightKg)] : dot;
  const end: GdPct = jr ? [X(dEnd), Y(target)] : dot;
  const quarter = (goal: Goal, t: number, k: 0 | 1 | 2): GdPct => {
    const r = QUARTERS[k];
    return [X(d0 + (dEnd - d0) * r), Y(goal.startWeightKg + (t - goal.startWeightKg) * r)];
  };
  const iso = (d: number) => formatShortDate(isoOf(d), s.today);
  // The first time label starts at the left edge and the last ends at the right (shared 9.18's time labels).
  const dates: GdChartDate[] = jr
    ? [
        { x: 0, text: iso(t0), align: 'start' },
        ...(X(today) > TODAY_FROM && X(today) < TODAY_TO ? [{ x: X(today), text: 'Today' }] : []),
        { x: 100, text: iso(t1), align: 'end' },
      ]
    : pts.map((p, i) => ({
        x: X(p.d),
        text: iso(p.d),
        ...(i === 0
          ? { align: 'start' as const }
          : i === pts.length - 1
            ? { align: 'end' as const }
            : {}),
      }));
  const words = (d: number, inSentence = false) => dateWords(isoOf(d), s.today, inSentence);
  // The path is a projection: it says so, and names the goal as reached or held instead of a date when it is.
  const est = jr ? journeyEstimate(g, z.w, s.today) : null;
  const goalEnd =
    est?.hold === true
      ? `The goal of ${target === null ? '' : kg(target)} is held.`
      : est?.reached === true
        ? `The goal of ${target === null ? '' : kg(target)} is reached.`
        : `The estimated path reaches the goal of ${target === null ? '' : kg(target)} about ${words(dProj)}.`;
  const name = jr
    ? `Weight from ${kg(g.startWeightKg)} on ${words(d0)}${weighedSince ? ` to ${kg(z.w)} now` : ', with no weigh-in since the goal began'}. ${goalEnd}`
    : `${pts.length} weigh-ins from ${words(a.d)} to ${words(z.d, true)}: ${kg(a.w)} to ${kg(z.w)}, lowest ${kg(dataLo)}, highest ${kg(dataHi)}.${target === null || g === null ? '' : ` The goal is ${kg(target)}.`}`;
  return {
    scale: { lo, span, low: lo, high: hi },
    line,
    dot,
    // Not drawn: parked on the end dot, so a far target never reaches outside the plot.
    goalY: goalShown && target !== null ? Y(target) : dot[1],
    goalOpacity: goalShown ? 1 : 0,
    goalLabel: target === null ? '' : `Goal ${kg(target)}`,
    planned: [start, end],
    fromHere: jr && pts.length > 1 ? [dot, [X(dProj), Y(target)]] : [dot, dot],
    marks: jr
      ? [quarter(g, target, 0), quarter(g, target, 1), quarter(g, target, 2)]
      : [dot, dot, dot],
    goalDot: end,
    journey: jr ? 1 : 0,
    dates,
    name,
  };
};

/** The caption (shared 9.18): what is drawn, or Journey's "The path to the goal". */
export const chartCaption = (section: ChartSection, range: ChartRange, weighIns: number): string =>
  section === 'journey'
    ? 'The path to the goal'
    : range === 'goal'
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

/** The range control's options for this client: hidden under 3 weigh-ins and on Journey; Goal from two weigh-ins since the goal began. */
export const chartRanges = (section: ChartSection, weighIns: number, sinceGoal: number) =>
  section === 'journey' || weighIns < 3
    ? []
    : CHART_RANGES.filter((r) => r.id !== 'goal' || sinceGoal >= GOAL_RANGE_MIN);

/** Journey's legend (shared 9.18): only with a weekly pace; the first two items only from two weigh-ins. */
export const chartLegend = (s: ProgressSeries, section: ChartSection) => {
  const g = s.goal;
  if (section !== 'journey' || g?.targetWeightKg == null || g.expectedWeeklyDeltaKg === 0)
    return [];
  const two = weighInsOf(s).length >= 2;
  return [
    ...(two
      ? [
          { id: 'l1', label: 'Weigh-ins' },
          { id: 'l2', label: 'From here' },
        ]
      : []),
    { id: 'l3', label: 'Planned' },
  ];
};
