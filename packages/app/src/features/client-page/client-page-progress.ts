import type { ProgressCheckIn, ProgressSeries } from '@gymos/contracts';
import { formatWeight, KG_PER_LB, type UnitPrefs } from '@gymos/core/units';
import type { GdChartDate, GdChartModel, GdPct } from '@gymos/ui';
import { formatShortDate, formatWeekdayDate } from '../../lib/format/dates';
import { verdictWords } from '../../lib/format/status';
import { TOO_EARLY } from '../check-in-deck/check-in-verdict';
import { GOAL_RANGE_MIN, journeyEstimate } from './client-page-chart';
import { dayNo, isoOf, paceSentence, type Sentence } from './client-page-view';

export type ProgressRange = 'recent' | 'goal' | 'all';

/** The range control's options (5.8): Recent, Goal, All. */
const RANGES = [
  { id: 'recent', label: 'Recent' },
  { id: 'goal', label: 'Goal' },
  { id: 'all', label: 'All' },
] as const satisfies readonly { id: ProgressRange; label: string }[];

const RECENT = 8;
/** The line is resampled to 48 points evenly in time, so it tweens point for point (5.8). */
const LINE_POINTS = 48;
const MIN_SPAN = 0.8;
/** The goal line stretches the scale only when the target is this many spans from the data (O207 item 9). */
const GOAL_NEAR = 1.2;
/** "Today" is printed only this far, in px, from the left and the right end (open point 23). */
const TODAY_CLEAR = { start: 88, end: 104 } as const;
/** A check-in counts as in range a hundredth of a day past either end (the file's `inr`). */
const EDGE = 0.01;
const MINUS = '−';

/** A weight in the coach's unit to `dp` decimals there, with the unit: "80.6 kg", "177.7 lb" (5.8, Units). */
export const weightText = (kg: number, units: UnitPrefs, dp = 1): string => {
  const w = formatWeight(kg, units.weight, dp);
  return `${w.value.toFixed(dp)} ${w.unit}`;
};

/** A change in the coach's unit: "−0.5 kg", "+0.2 kg", "no change" under 0.05 kg (5.10). */
export const changeText = (kg: number, units: UnitPrefs): string =>
  Math.abs(kg) < 0.05 ? 'no change' : `${kg < 0 ? MINUS : '+'}${weightText(Math.abs(kg), units)}`;

/** "Sat 5 Dec", the year added when it is not this year (the file's `fD`). */
export const weekdayDate = (iso: string, today: string): string =>
  `${formatWeekdayDate(iso)}${iso.slice(0, 4) === today.slice(0, 4) ? '' : ` ${iso.slice(0, 4)}`}`;

/** The check-ins, oldest first, as the series sends them. */
export const checkInsOf = (s: ProgressSeries): ProgressCheckIn[] =>
  s.events.filter((e): e is ProgressCheckIn => e.kind === 'CHECK_IN');

/** The weighed check-ins, oldest first: the chart's points (the file's `D.w`). */
const weighedOf = (s: ProgressSeries) =>
  checkInsOf(s).flatMap((c) =>
    c.weightKg === null ? [] : [{ id: c.id, d: dayNo(c.date), w: c.weightKg }],
  );

/** The verdict in words (5.10, check-in doc 5.14); "Completed" with none (open point 28). */
export const verdictText = (c: ProgressCheckIn): string =>
  c.status === 'SKIPPED'
    ? 'Skipped'
    : c.verdict === null
      ? 'Completed'
      : c.verdictReasons?.some((r) => r.code === 'TOO_EARLY_TO_TELL') === true
        ? TOO_EARLY.label
        : verdictWords(c.verdict).label;

/** Where the client stands against the plan, from the latest weighed check-in or the goal's start weight. */
const estimateOf = (s: ProgressSeries) => {
  const g = s.goal;
  if (g === null) return null;
  return journeyEstimate(g, weighedOf(s).at(-1)?.w ?? g.startWeightKg, s.today);
};

/**
 * Goal has a line: the planned path (a pace and a target), or two weighed check-ins since the goal began, as
 * Overview's `GOAL_RANGE_MIN`. Without one the chart would fall back to the latest weigh-ins (review of #537, finding 12).
 */
const goalDraws = (s: ProgressSeries): boolean => {
  const g = s.goal;
  if (g === null) return false;
  if (g.expectedWeeklyDeltaKg !== 0 && g.targetWeightKg !== null) return true;
  const d0 = dayNo(g.startDate);
  return weighedOf(s).filter((p) => p.d >= d0).length >= GOAL_RANGE_MIN;
};

/**
 * The range control's options for this client (5.8): none under three; Goal only when it has a line; All only with
 * a check-in older than the goal.
 */
export const progressRanges = (s: ProgressSeries) => {
  const v = weighedOf(s);
  const d0 = s.goal === null ? null : dayNo(s.goal.startDate);
  if (v.length < 3) return [];
  const older = d0 !== null && (v[0]?.d ?? d0) < d0;
  const goal = goalDraws(s);
  return RANGES.filter((r) => (r.id !== 'all' || older) && (r.id !== 'goal' || goal));
};

/**
 * The range drawn: the pick, or where it is not offered Goal (the section opens on Goal, O403), or Recent when Goal
 * is not offered either.
 */
export const progressRange = (s: ProgressSeries, picked: ProgressRange): ProgressRange => {
  const offered = progressRanges(s);
  if (offered.some((r) => r.id === picked)) return picked;
  return offered.length === 0 || goalDraws(s) ? 'goal' : 'recent';
};

/** The caption (5.8). */
export const progressCaption = (s: ProgressSeries, range: ProgressRange): string => {
  const g = s.goal;
  // Goal with no line of its own draws the latest check-ins, so it says so.
  if (range === 'recent' || (range === 'goal' && !goalDraws(s)))
    return `Last ${Math.min(RECENT, weighedOf(s).length)} check-ins`;
  if (range === 'all') return 'All check-ins';
  return g !== null && g.expectedWeeklyDeltaKg !== 0 && g.targetWeightKg !== null
    ? 'The path to the goal'
    : 'Since the goal began';
};

/** A weighed check-in on the chart, in percent of the plot. */
export type ProgressPoint = { id: string; x: number; y: number };

/**
 * Progress's chart (design 5.8, the file's `model()`): the weighed check-ins placed in time, the line resampled to 48
 * points, the goal line, and on Goal with a weekly pace and a target the planned path, the path from here, the goal
 * dot and today's hairline; the check-in marks, the weave, and with Everything the other weigh-ins and
 * plan versions. Geometry is in kg; the scale is in the coach's unit, so the axis labels are. `plotWidth` places the
 * "Today" label; null until the plot is measured. Null when there is too little to draw.
 */
export const progressChart = (
  s: ProgressSeries,
  range: ProgressRange,
  units: UnitPrefs,
  everything: boolean,
  plotWidth: number | null,
): { model: GdChartModel; points: ProgressPoint[] } | null => {
  const g = s.goal;
  if (g === null) return null;
  const today = dayNo(s.today);
  const cis = checkInsOf(s);
  const v = weighedOf(s);
  const target = g.targetWeightKg;
  const weekly = g.expectedWeeklyDeltaKg;
  const d0 = dayNo(g.startDate);
  const jr = range === 'goal' && weekly !== 0 && target !== null;
  let pts = range === 'goal' ? v.filter((p) => p.d >= d0) : range === 'all' ? v : v.slice(-RECENT);
  // The goal's own start weight anchors the line.
  if (jr && (pts.length === 0 || (pts[0]?.d ?? d0) > d0))
    pts = [{ id: '', d: d0, w: g.startWeightKg }, ...pts];
  if (pts.length < 2 && !jr) pts = v.slice(-RECENT);
  if (pts.length < 2 && !jr) return null;
  const a = pts[0];
  const z = pts[pts.length - 1];
  if (a === undefined || z === undefined) throw new Error('progressChart: no points');
  const e = estimateOf(s);
  let t0 = a.d;
  let t1 = z.d;
  let lo = Math.min(...pts.map((p) => p.w));
  let hi = Math.max(...pts.map((p) => p.w));
  const dataLo = lo;
  const dataHi = hi;
  let goalShown = false;
  let dEnd = 0;
  let dProj = 0;
  const reached = e === null || e.hold || e.reached;
  if (jr) {
    dEnd = d0 + Math.abs((target - g.startWeightKg) / weekly) * 7;
    dProj = reached ? z.d : e.projected;
    t0 = d0;
    t1 = Math.max(dEnd, dProj, today + 7);
    lo = Math.min(lo, target);
    hi = Math.max(hi, target);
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
  const fromHere = jr && v.length > 0 && !reached;
  const inRange = (d: number) => d >= t0 - EDGE && d <= t1 + EDGE;
  const nowX = X(today);
  const now = jr && nowX > 1 && nowX < 99;
  const nodes = cis
    .filter((c) => c.status === 'COMPLETED' && inRange(dayNo(c.date)))
    .map((c) => X(dayNo(c.date)));
  const gaps = cis
    .filter((c) => c.status === 'SKIPPED' && inRange(dayNo(c.date)))
    .map((c) => X(dayNo(c.date)));
  const overdue = cis.some((c) => c.status === 'DUE' && dayNo(c.date) < today);
  const points = v.filter((p) => inRange(p.d)).map((p) => ({ id: p.id, x: X(p.d), y: Y(p.w) }));
  const short = (d: number) => formatShortDate(isoOf(Math.round(d)), s.today);
  const long = (d: number) => weekdayDate(isoOf(Math.round(d)), s.today);
  const wt = (kg: number) => weightText(kg, units);
  const todayFits =
    plotWidth !== null &&
    (nowX / 100) * plotWidth > TODAY_CLEAR.start &&
    ((100 - nowX) / 100) * plotWidth > TODAY_CLEAR.end;
  const dates: GdChartDate[] = jr
    ? [
        { x: 0, text: short(t0), align: 'start' },
        ...(now && todayFits ? [{ x: nowX, text: 'Today' }] : []),
        { x: 100, text: short(t1), align: 'end' },
      ]
    : [
        { x: 0, text: short(a.d), align: 'start' },
        { x: 100, text: z.d === today ? 'Today' : short(z.d), align: 'end' },
      ];
  const name = jr
    ? `Weight from ${wt(g.startWeightKg)} on ${long(d0)} to ${wt(z.w)} ${v.length > 0 ? 'at the last check-in' : 'at the start'}, and the path to the goal of ${wt(target)}, about ${long(v.length > 0 ? dProj : dEnd)}.`
    : `${pts.length} check-ins from ${long(a.d)} to ${long(z.d)}: ${wt(a.w)} to ${wt(z.w)}, lowest ${wt(dataLo)}, highest ${wt(dataHi)}.${target === null ? '' : ` The goal is ${wt(target)}.`}`;
  // The axis labels are in the coach's unit; the plot's geometry is not (5.8, Units).
  const f = units.weight === 'lb' ? 1 / KG_PER_LB : 1;
  const ends: readonly [GdPct, GdPct] = [dot, dot];
  return {
    points,
    model: {
      scale: { lo: lo * f, span: span * f, low: lo * f, high: hi * f },
      line,
      dot,
      goalY: goalShown && target !== null ? Y(target) : dot[1],
      goalOpacity: goalShown ? 1 : 0,
      goalLabel: target === null ? '' : `Goal ${wt(target)}`,
      planned: jr
        ? [
            [X(d0), Y(g.startWeightKg)],
            [X(dEnd), Y(target)],
          ]
        : ends,
      fromHere: fromHere ? [dot, [X(dProj), Y(target)]] : ends,
      goalDot: jr ? [X(dEnd), Y(target)] : dot,
      journey: jr ? 1 : 0,
      dates,
      name,
      // Every mark; the chart's layer leaves them out past 26 (`gdChartCheckInMarks` in `gd-chart-model.ts`), where the weave carries them.
      checkIns: points.map((p): GdPct => [p.x, p.y]),
      today: now ? nowX : null,
      weave: {
        nodes,
        gaps,
        tail: overdue && nodes.length > 0 ? Math.min(100, nowX) : null,
      },
      ...(everything
        ? {
            visits: s.events.flatMap((ev): GdPct[] =>
              ev.kind === 'VITALS' && ev.weightKg !== null && inRange(dayNo(ev.date))
                ? [[X(dayNo(ev.date)), Y(ev.weightKg)]]
                : [],
            ),
            planTicks: s.events.flatMap((ev) =>
              ev.kind === 'PLAN_PUBLISHED' && inRange(dayNo(ev.date)) ? [X(dayNo(ev.date))] : [],
            ),
          }
        : {}),
    },
  };
};

/** The metric (5.8): the latest weighed check-in in the coach's unit, or the goal's start weight before any. */
export const progressMetric = (s: ProgressSeries, units: UnitPrefs) => {
  const g = s.goal;
  if (g === null) return null;
  const last = weighedOf(s).at(-1);
  const w = formatWeight(last?.w ?? g.startWeightKg, units.weight);
  const change = last === undefined ? 0 : Math.round((last.w - g.startWeightKg) * 10) / 10;
  return {
    num: w.value.toFixed(1),
    unit: w.unit,
    caption:
      last === undefined
        ? `at the goal's start, ${weekdayDate(g.startDate, s.today)}`
        : change === 0
          ? 'no change since the goal began'
          : `${changeText(change, units)} since the goal began`,
  };
};

/** The pace sentence (5.8: 5.5's words, from the check-in weights, in the coach's unit); none without a target. */
export const progressPace = (s: ProgressSeries, units: UnitPrefs): Sentence | null => {
  const g = s.goal;
  if (g === null) return null;
  const v = weighedOf(s);
  return paceSentence(g, v.at(-1)?.w ?? g.startWeightKg, v.length, s.today, (kg) =>
    weightText(kg, units),
  );
};

/** The legend (5.8): the three path items only with a target; the crossing from two weighed check-ins. */
export const progressLegend = (s: ProgressSeries) => {
  const g = s.goal;
  const n = weighedOf(s).length;
  const target = g?.targetWeightKg != null;
  const pace = g !== null && g.expectedWeeklyDeltaKg !== 0 && target;
  return [
    ...(n > 0 && target ? [{ id: 'l1', label: 'Weigh-ins' }] : []),
    ...(n > 0 && pace ? [{ id: 'l2', label: 'From here' }] : []),
    ...(pace ? [{ id: 'l3', label: 'Planned' }] : []),
    ...(n > 1 ? [{ id: 'lw', label: 'A crossing is a check-in' }] : []),
  ];
};

/** The slider's value text (9.1): "Tue 1 Dec, 80.6 kg, On track". */
export const progressValueText = (c: ProgressCheckIn, today: string, units: UnitPrefs): string =>
  `${weekdayDate(c.date, today)}, ${c.weightKg === null ? 'skipped' : weightText(c.weightKg, units)}, ${verdictText(c)}`;

/** The caption while a check-in is in hand (5.8): "1 Dec · 80.6 kg", then the change from 1024. */
export const progressHandCaption = (c: ProgressCheckIn, today: string, units: UnitPrefs) => ({
  main: `${formatShortDate(c.date, today)} · ${c.weightKg === null ? 'skipped' : weightText(c.weightKg, units)}`,
  change: c.changeKg === null ? null : changeText(c.changeKg, units),
});

/** "planned by now {79.4 kg}" on today's rule (5.10): with a target, a pace, a weighed check-in, not reached. */
export const plannedByNow = (s: ProgressSeries): number | null => {
  const e = estimateOf(s);
  return e === null || e.hold || e.reached || weighedOf(s).length === 0 ? null : e.planned;
};

/** The projected day the target is reached, for the record's future row; null when there is none. */
export const projectedDay = (s: ProgressSeries): number | null => {
  const e = estimateOf(s);
  return e === null || e.hold || e.reached || weighedOf(s).length === 0 ? null : e.projected;
};
