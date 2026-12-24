import { describe, expect, it } from 'vitest';
import type { Goal, ProgressEvent, ProgressSeries } from '@gymos/contracts';
import type { UnitPrefs } from '@gymos/core/units';
import {
  progressCaption,
  progressChart,
  progressLegend,
  progressMetric,
  progressPace,
  progressRange,
  progressRanges,
  progressValueText,
} from './client-page-progress';
import { changeText, sentenceText } from './client-page-view';

const TODAY = '2026-12-10';
const KG: UnitPrefs = { weight: 'kg', height: 'cm', length: 'cm' };
const LB: UnitPrefs = { weight: 'lb', height: 'ft_in', length: 'in' };

const goal = (over: Partial<Goal> = {}): Goal => ({
  id: 'g1',
  preset: 'LOSE',
  rate: 'STANDARD',
  startDate: '2026-10-01',
  startWeightKg: 88,
  targetWeightKg: 78,
  targetDate: null,
  expectedWeeklyDeltaKg: -0.5,
  targetKcal: null,
  initialTargets: null,
  tdeeEstimate: null,
  checkinWeekday: 1,
  status: 'ACTIVE',
  ...over,
});

const day = (i: number) => new Date(Date.UTC(2026, 9, 1 + i * 7)).toISOString().slice(0, 10);
const ci = (date: string, w: number | null, over: Record<string, unknown> = {}): ProgressEvent =>
  ({
    kind: 'CHECK_IN',
    id: `ci${date}`,
    goalId: 'g1',
    date,
    status: w === null ? 'SKIPPED' : 'COMPLETED',
    completedAt: null,
    weightKg: w,
    changeKg: null,
    adherenceRating: null,
    verdict: null,
    verdictReasons: null,
    coachNotes: null,
    ...over,
  }) as unknown as ProgressEvent;
const vit = (date: string, weightKg: number): ProgressEvent =>
  ({ kind: 'VITALS', id: `v${date}`, date, weightKg }) as unknown as ProgressEvent;
const pub = (date: string, version: number): ProgressEvent => ({
  kind: 'PLAN_PUBLISHED',
  id: `p${version}`,
  version,
  status: 'PUBLISHED',
  publishedAt: `${date}T10:00:00Z`,
  date,
});
const series = (events: ProgressEvent[], g: Goal | null = goal()): ProgressSeries => ({
  today: TODAY,
  goal: g,
  events,
});
/** Ten weekly check-ins from the goal's start, 0.5 kg down each, on the planned path. */
const onPath = Array.from({ length: 10 }, (_, i) => ci(day(i + 1), 87.5 - 0.5 * i));

describe('Progress: the range (design 5.8)', () => {
  it('opens on Goal; hides the control under three weighed check-ins; All only with one older than the goal', () => {
    expect(progressRanges(series(onPath)).map((r) => r.id)).toEqual(['recent', 'goal']);
    const older = [ci('2026-09-20', 89), ...onPath];
    expect(progressRanges(series(older)).map((r) => r.id)).toEqual(['recent', 'goal', 'all']);
    expect(progressRanges(series(onPath.slice(0, 2)))).toEqual([]);
    expect(progressRange(series(onPath), 'all')).toBe('goal');
    expect(progressRange(series(onPath.slice(0, 2)), 'recent')).toBe('goal');
    expect(progressRange(series(older), 'all')).toBe('all');
  });

  it('captions each range, and Goal without a pace or a target as "Since the goal began"', () => {
    const s = series(onPath);
    expect(progressCaption(s, 'goal')).toBe('The path to the goal');
    expect(progressCaption(s, 'recent')).toBe('Last 8 check-ins');
    expect(progressCaption(s, 'all')).toBe('All check-ins');
    expect(progressCaption(series(onPath, goal({ expectedWeeklyDeltaKg: 0 })), 'goal')).toBe(
      'Since the goal began',
    );
    expect(progressCaption(series(onPath, goal({ targetWeightKg: null })), 'goal')).toBe(
      'Since the goal began',
    );
  });
});

describe('Progress: Goal with too little since the goal began (review of #537, finding 12)', () => {
  // No pace, so no planned path: Goal needs two weighed check-ins since the start, as Overview's GOAL_RANGE_MIN.
  const flat = goal({ expectedWeeklyDeltaKg: 0, startDate: '2026-11-20' });
  const before = [ci('2026-10-20', 88), ci('2026-10-27', 87.6), ci('2026-11-03', 87.1)];
  it('is not offered, and the section opens on Recent', () => {
    const s = series([...before, ci('2026-11-24', 86.8)], flat);
    expect(progressRanges(s).map((r) => r.id)).toEqual(['recent', 'all']);
    expect(progressRange(s, 'goal')).toBe('recent');
  });
  it('drawn without a control, it is captioned as what it shows, not "Since the goal began"', () => {
    const s = series(before.slice(0, 2), flat);
    expect(progressRanges(s)).toEqual([]);
    expect(progressRange(s, 'goal')).toBe('goal');
    expect(progressCaption(s, 'goal')).toBe('Last 2 check-ins');
  });
});

describe('Progress: the chart model (design 5.8)', () => {
  it('runs Goal from the start to the planned end with 48 points, the paths ahead, today and the weave', () => {
    const c = progressChart(series(onPath), 'goal', KG, false, 300);
    if (c === null) throw new Error('expected a chart');
    const m = c.model;
    expect(m.line).toHaveLength(48);
    expect(m.line[0]?.[0]).toBe(0);
    expect(m.journey).toBe(1);
    expect(m.goalOpacity).toBe(1);
    expect(m.goalLabel).toBe('Goal 78.0 kg');
    expect(m.marks).toBeUndefined();
    expect(m.checkIns).toHaveLength(10);
    expect(m.today).not.toBeNull();
    expect(m.weave?.nodes).toHaveLength(10);
    expect(m.dates.map((d) => d.text)).toEqual(['1 Oct', 'Today', '18 Feb 2027']);
    expect(c.points.map((p) => p.id)).toEqual(onPath.map((e) => e.id));
    expect(m.name).toMatch(/^Weight from 88\.0 kg on Thu 1 Oct to 83\.0 kg at the last check-in/);
  });

  it('prints "Today" only 88 px clear of the left end and 104 px of the right', () => {
    const narrow = progressChart(series(onPath), 'goal', KG, false, 120);
    expect(narrow?.model.dates.map((d) => d.text)).toEqual(['1 Oct', '18 Feb 2027']);
    const unknown = progressChart(series(onPath), 'goal', KG, false, null);
    expect(unknown?.model.dates.map((d) => d.text)).toEqual(['1 Oct', '18 Feb 2027']);
  });

  it('without a target: no goal line, label, paths, dot or hairline; the name has no goal sentence', () => {
    const c = progressChart(series(onPath, goal({ targetWeightKg: null })), 'goal', KG, false, 300);
    if (c === null) throw new Error('expected a chart');
    expect(c.model.goalOpacity).toBe(0);
    expect(c.model.goalLabel).toBe('');
    expect(c.model.journey).toBe(0);
    expect(c.model.today).toBeNull();
    expect(c.model.fromHere[0]).toEqual(c.model.fromHere[1]);
    expect(c.model.name).toMatch(/^10 check-ins from .*highest 87\.5 kg\.$/);
  });

  it('puts the axis in the coach unit: the scale in lb, the geometry unchanged', () => {
    const kg = progressChart(series(onPath), 'recent', KG, false, 300);
    const lb = progressChart(series(onPath), 'recent', LB, false, 300);
    if (kg === null || lb === null) throw new Error('expected charts');
    expect(lb.model.line).toEqual(kg.model.line);
    expect(lb.model.scale.lo).toBeCloseTo(kg.model.scale.lo / 0.45359237, 6);
    expect(lb.model.scale.span).toBeCloseTo(kg.model.scale.span / 0.45359237, 6);
    expect(lb.model.name).toContain('lb');
    expect(lb.model.name).not.toContain('kg');
  });

  it('marks every weighed check-in in range; Everything adds the hollow dots and plan ticks in range', () => {
    const evs = [...onPath, vit('2026-10-20', 87), pub('2026-10-02', 2)];
    const all = progressChart(series(evs), 'goal', KG, true, 300)?.model;
    expect(all?.visits).toHaveLength(1);
    expect(all?.planTicks).toHaveLength(1);
    expect(progressChart(series(evs), 'goal', KG, false, 300)?.model.visits).toBeUndefined();
  });

  it('draws a faint tail to today while a check-in is overdue, and a gap over a skipped one', () => {
    const evs = [
      ci(day(1), 87.5),
      ci(day(2), null),
      ci(day(3), 86.5),
      ci('2026-12-01', null, { status: 'DUE' }),
    ];
    const m = progressChart(series(evs), 'goal', KG, false, 300)?.model;
    expect(m?.weave?.gaps).toHaveLength(1);
    expect(m?.weave?.tail).not.toBeNull();
  });

  it('is null with a pace of 0 and under two weighed check-ins (too little to draw)', () => {
    const g = goal({ expectedWeeklyDeltaKg: 0 });
    expect(progressChart(series([ci(day(1), 87)], g), 'goal', KG, false, 300)).toBeNull();
    expect(progressChart(series([ci(day(1), 87)]), 'goal', KG, false, 300)).not.toBeNull();
  });
});

describe('Progress: the metric, pace, legend and slider words (design 5.8)', () => {
  it.each([
    [0.04, 'no change', '+0.1 lb'],
    [-0.03, 'no change', '−0.1 lb'],
    [-0.02, 'no change', 'no change'],
    [-0.05, '−0.1 kg', '−0.1 lb'],
    [0, 'no change', 'no change'],
  ])('words a change of %s kg by the figure it shows', (kg, inKg, inLb) => {
    expect(changeText(kg, KG)).toBe(inKg);
    expect(changeText(kg, LB)).toBe(inLb);
  });

  it('reads the latest weighed check-in in the coach unit, or the goal start before any', () => {
    expect(progressMetric(series(onPath), KG)).toEqual({
      num: '83.0',
      unit: 'kg',
      caption: '−5.0 kg since the goal began',
    });
    expect(progressMetric(series(onPath), LB)).toEqual({
      num: '183.0',
      unit: 'lb',
      caption: '−11.0 lb since the goal began',
    });
    expect(progressMetric(series([ci('2026-12-05', 82.95)]), LB)?.caption).toBe(
      '−11.1 lb since the goal began',
    );
    expect(progressMetric(series([]), KG)).toEqual({
      num: '88.0',
      unit: 'kg',
      caption: "at the goal's start, Thu 1 Oct",
    });
  });

  it('says the pace in the coach unit, and none without a target', () => {
    expect(sentenceText(progressPace(series(onPath), LB) ?? [])).toContain('lb');
    expect(progressPace(series(onPath, goal({ targetWeightKg: null })), KG)).toBeNull();
  });

  it('keeps only the crossing in the legend without a target', () => {
    expect(progressLegend(series(onPath)).map((l) => l.label)).toEqual([
      'Weigh-ins',
      'From here',
      'Planned',
      'A crossing is a check-in',
    ]);
    expect(
      progressLegend(series(onPath, goal({ targetWeightKg: null }))).map((l) => l.label),
    ).toEqual(['A crossing is a check-in']);
  });

  it('words the slider value with "Completed" for a check-in with no verdict', () => {
    const c = onPath[0];
    if (c?.kind !== 'CHECK_IN') throw new Error('fixture');
    expect(progressValueText(c, TODAY, KG)).toBe('Thu 8 Oct, 87.5 kg, Completed');
    expect(progressValueText({ ...c, verdict: 'REFER_REVIEW' }, TODAY, LB)).toBe(
      'Thu 8 Oct, 192.9 lb, Red flag',
    );
  });
});
