import { describe, expect, it } from 'vitest';
import type { ClientDetail, Goal, ProgressEvent, ProgressSeries } from '@gymos/contracts';
import {
  chartCaption,
  chartLegend,
  chartRanges,
  clientPageChart,
  weighInsSinceGoal,
} from './client-page-chart';
import { journeyRail } from './client-page-journey';
import { planBlock, planDietGroups, planGoalRows } from './client-page-plan';
import { sentenceText } from './client-page-view';

const TODAY = '2026-12-10';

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

const vitals = (date: string, weightKg: number): ProgressEvent =>
  ({ kind: 'VITALS', id: `v${date}`, date, weightKg }) as unknown as ProgressEvent;
const checkIn = (date: string, status = 'COMPLETED'): ProgressEvent =>
  ({
    kind: 'CHECK_IN',
    id: `ci${date}`,
    goalId: 'g1',
    date,
    status,
    completedAt: null,
    weightKg: null,
    changeKg: null,
    adherenceRating: null,
    verdict: null,
    verdictReasons: null,
    coachNotes: null,
  }) as unknown as ProgressEvent;

/** Eleven weekly weigh-ins from 88 on the goal's start down 0.5 a week: on the planned path. */
const onPath = Array.from({ length: 11 }, (_, i) =>
  vitals(new Date(Date.UTC(2026, 9, 1 + i * 7)).toISOString().slice(0, 10), 88 - 0.5 * i),
);
const series = (events: ProgressEvent[], g: Goal | null = goal()): ProgressSeries => ({
  today: TODAY,
  goal: g,
  events,
});

const detail = (over: Partial<ClientDetail> = {}): ClientDetail =>
  ({
    client: { id: 'c1', name: 'Demo', activityLevel: 1.55, intake: null, dob: null },
    goal: goal(),
    latestWeightKg: 83,
    goalProgressPct: 50,
    dietaryProfile: null,
    plans: [],
    recentCheckIns: [],
    ...over,
  }) as unknown as ClientDetail;

const plan = (status: string, version: number, id = `p${version}`) => ({
  id,
  version,
  title: null,
  status,
  targets: { kcal: 2100, proteinG: 150, carbsG: 210, fatG: 70, fiberG: 30 },
  publishedAt: status === 'PUBLISHED' ? '2026-11-10T22:00:00Z' : null,
});

describe('the page chart (shared 9.18, "On the client page")', () => {
  it('places the weigh-ins in time and resamples the line to 32 points', () => {
    const events = [vitals('2026-12-01', 84), vitals('2026-12-03', 83.6), vitals('2026-12-10', 83)];
    const m = clientPageChart(series(events, null), 'overview', 'recent');
    expect(m?.line).toHaveLength(32);
    expect(m?.dates.map((d) => [Math.round(d.x * 10) / 10, d.text])).toEqual([
      [0, '1 Dec'],
      [22.2, '3 Dec'],
      [100, '10 Dec'],
    ]);
    expect(m?.dot[0]).toBe(100);
    expect(m?.goalOpacity).toBe(0);
    expect(m?.journey).toBe(0);
  });
  it('draws the goal line on Overview only when the target is near the data, stretching the scale to it', () => {
    const events = [vitals('2026-12-01', 84), vitals('2026-12-10', 83)];
    const near = clientPageChart(
      series(events, goal({ targetWeightKg: 82 })),
      'overview',
      'recent',
    );
    expect(near?.goalOpacity).toBe(1);
    expect(near?.scale.lo).toBe(82);
    expect(near?.goalLabel).toBe('Goal 82.0 kg');
    const far = clientPageChart(series(events), 'overview', 'recent');
    expect(far?.goalOpacity).toBe(0);
    expect(far?.scale.lo).toBe(83);
    // Not drawn, the goal line is parked on the end dot so it never reaches outside the plot.
    expect(far?.goalY).toBe(far?.dot[1]);
  });
  it('keeps the last 8 on Recent, every weigh-in on All, and those since the goal on Goal', () => {
    const early = [vitals('2026-09-01', 90), vitals('2026-09-15', 89)];
    const all = [...early, ...onPath];
    expect(clientPageChart(series(all), 'overview', 'recent')?.dates).toHaveLength(8);
    expect(clientPageChart(series(all), 'overview', 'all')?.dates).toHaveLength(13);
    expect(clientPageChart(series(all), 'overview', 'goal')?.dates).toHaveLength(11);
  });
  it('none under two weigh-ins outside Journey; Journey with a pace draws from one', () => {
    expect(clientPageChart(series([vitals('2026-12-10', 83)]), 'overview', 'recent')).toBeNull();
    const one = clientPageChart(series([vitals('2026-12-10', 83)]), 'journey', 'recent');
    expect(one?.journey).toBe(1);
    expect(one?.fromHere[0]).toEqual(one?.fromHere[1]);
    expect(clientPageChart(series([]), 'journey', 'recent')).toBeNull();
  });
  it('runs Journey on from the goal start to the planned end, with the quarter marks on the planned path', () => {
    const m = clientPageChart(series(onPath), 'journey', 'recent');
    if (m === null) throw new Error('expected a chart');
    // 10 kg at 0.5 a week: 140 days from 1 Oct is 18 Feb.
    expect(m.dates.map((d) => d.text)).toEqual(['1 Oct', 'Today', '18 Feb 2027']);
    // The first label starts at the left edge and the last ends at the right, so neither leaves the pane.
    expect(m.dates.map((d) => d.align)).toEqual(['start', undefined, 'end']);
    expect(m.planned[0][0]).toBe(0);
    expect(m.planned[1][0]).toBe(100);
    expect(m.marks[1][0]).toBeCloseTo(50);
    expect(m.goalOpacity).toBe(1);
    expect(m.name).toBe(
      'Weight from 88.0 kg on Thu 1 Oct to 83.0 kg now. The estimated path reaches the goal of 78.0 kg about Thu 18 Feb 2027.',
    );
  });
  it('names Journey with no weigh-in since the goal began without a "now" weight', () => {
    const m = clientPageChart(series([vitals('2026-09-20', 90)]), 'journey', 'recent');
    expect(m?.name).toMatch(
      /^Weight from 88\.0 kg on Thu 1 Oct, with no weigh-in since the goal began\. /,
    );
    expect(m?.name).not.toContain('now');
    expect(m?.name).toContain('estimated');
  });
  it('names Journey as reached, not a date, once the goal weight is passed', () => {
    const m = clientPageChart(series([vitals('2026-12-10', 77.5)]), 'journey', 'recent');
    expect(m?.name).toBe(
      'Weight from 88.0 kg on Thu 1 Oct to 77.5 kg now. The goal of 78.0 kg is reached.',
    );
  });
  it('counts weigh-ins since the goal began, and offers Goal only from two', () => {
    const before = [vitals('2026-09-20', 90), vitals('2026-09-25', 89), vitals('2026-09-28', 89)];
    const s1 = series([...before, vitals('2026-10-05', 87)]);
    expect(weighInsSinceGoal(s1)).toBe(1);
    expect(chartRanges('overview', 4, weighInsSinceGoal(s1)).map((r) => r.id)).toEqual([
      'recent',
      'all',
    ]);
    const s2 = series([...before, vitals('2026-10-05', 87), vitals('2026-10-12', 86)]);
    expect(weighInsSinceGoal(s2)).toBe(2);
    expect(chartRanges('overview', 5, weighInsSinceGoal(s2)).map((r) => r.id)).toContain('goal');
    expect(weighInsSinceGoal(series(before, null))).toBe(0);
  });
  it('names the Overview plot with its range, lows and highs and the goal', () => {
    const m = clientPageChart(series(onPath), 'overview', 'recent');
    expect(m?.name).toBe(
      '8 weigh-ins from Thu 22 Oct to today: 86.5 kg to 83.0 kg, lowest 83.0 kg, highest 86.5 kg. The goal is 78.0 kg.',
    );
  });
  it('captions, ranges and legend', () => {
    expect(chartCaption('overview', 'recent', 5)).toBe('Last 5 weigh-ins');
    expect(chartCaption('overview', 'recent', 20)).toBe('Last 8 weigh-ins');
    expect(chartCaption('overview', 'goal', 20)).toBe('Since the goal began');
    expect(chartCaption('journey', 'all', 20)).toBe('The path to the goal');
    expect(chartRanges('overview', 3, 2).map((r) => r.id)).toEqual(['recent', 'goal', 'all']);
    expect(chartRanges('overview', 3, 1).map((r) => r.id)).toEqual(['recent', 'all']);
    expect(chartRanges('overview', 2, 5)).toEqual([]);
    expect(chartRanges('journey', 9, 5)).toEqual([]);
    expect(chartLegend(series(onPath), 'journey').map((l) => l.label)).toEqual([
      'Weigh-ins',
      'From here',
      'Planned',
    ]);
    expect(chartLegend(series([vitals('2026-12-10', 83)]), 'journey').map((l) => l.label)).toEqual([
      'Planned',
    ]);
    expect(chartLegend(series(onPath, goal({ expectedWeeklyDeltaKg: 0 })), 'journey')).toEqual([]);
    expect(chartLegend(series(onPath), 'overview')).toEqual([]);
  });
});

describe('Journey: "The path" (design 5.8)', () => {
  it('lists the start, today, the next check-in, the quarters not reached and the goal', () => {
    const rows = journeyRail(
      series([
        ...onPath,
        checkIn('2026-11-02'),
        checkIn('2026-11-09', 'SKIPPED'),
        checkIn('2026-12-14', 'DUE'),
      ]),
    );
    expect(rows.map((r) => [r.kind, r.date, sentenceText(r.line), r.more ?? ''])).toEqual([
      ['past', 'Thu 1 Oct', 'Goal began at 88.0 kg', '1 check-in since, 1 skipped'],
      ['now', 'Today', '83.0 kg', 'On the planned 83.0 kg path'],
      ['next', 'Mon 14 Dec', 'Next check-in', ''],
      ['next', 'About 14 Jan 2027', 'Three quarters at 80.5 kg', ''],
      ['next', 'About 18 Feb 2027', 'Goal at 78.0 kg', 'Estimated. Progress can move this.'],
    ]);
  });
  it('says the first weigh-in, an overdue check-in, and holds near a maintain goal', () => {
    const first = journeyRail(series([vitals('2026-12-10', 88), checkIn('2026-12-07', 'DUE')]));
    expect(first[1]?.more).toBe('The first weigh-in. The path ahead is the plan');
    expect(sentenceText(first[2]?.line ?? [])).toBe('Check-in overdue');
    const hold = journeyRail(
      series(onPath, goal({ expectedWeeklyDeltaKg: 0, preset: 'MAINTAIN', targetWeightKg: 83.3 })),
    );
    expect(hold.map((r) => r.more ?? '')).toEqual(['', 'Holding near the 83.3 kg goal']);
  });
  it('is empty without a goal', () => {
    expect(journeyRail(series(onPath, null))).toEqual([]);
  });
});

describe('Plan (design 5.9)', () => {
  it('a published plan: version, chip, since, kcal with a comma, the engine’s grams, the open action', () => {
    const b = planBlock(
      detail({ plans: [plan('PUBLISHED', 3)] as never }),
      series([
        {
          kind: 'PLAN_PUBLISHED',
          id: 'p3',
          version: 3,
          status: 'PUBLISHED',
          publishedAt: '2026-11-10T22:00:00Z',
          date: '2026-11-11',
        },
      ]),
    );
    if (b.kind !== 'plan') throw new Error('expected a plan');
    expect(b).toMatchObject({
      version: 3,
      chip: { label: 'Published', dot: 'filled' },
      since: 'since Wed 11 Nov',
      kcal: '2,100',
      fibreG: 30,
      line: null,
      action: { label: 'Open plan', primary: false },
      href: '/clients/c1/plan',
    });
    expect(b.macros.map((m) => m.grams)).toEqual([150, 210, 70]);
    expect(b.barName).toBe(
      "Split of the macros' energy: protein 29 percent, carbohydrate 41 percent, fat 30 percent",
    );
  });
  it('a draft says the live version stays; needs review warns', () => {
    const draft = planBlock(
      detail({ plans: [plan('DRAFT', 4), plan('PUBLISHED', 3)] as never }),
      series([]),
    );
    expect(draft).toMatchObject({
      since: null,
      chip: { label: 'Draft', dot: 'hollow' },
      line: {
        text: 'The client cannot see this version until you publish. Version 3 stays live until then.',
        warn: false,
      },
      action: { label: 'Review draft', primary: true },
    });
    expect(
      planBlock(detail({ plans: [plan('NEEDS_REVIEW', 2)] as never }), series([])),
    ).toMatchObject({
      line: {
        text: 'The dietary profile changed. The plan is blocked until you review it.',
        warn: true,
      },
      action: { label: 'Review plan', primary: true },
    });
  });
  it('no plan: the empty note, with a goal or without', () => {
    expect(planBlock(detail(), series([]))).toMatchObject({
      kind: 'empty',
      title: 'No meal plan yet',
      // Options per meal replaced the seven-day week (plan design.md 10.3, open point 25).
      line: 'A draft is built from the goal and the dietary profile, with options for each meal.',
      action: 'Generate draft plan',
    });
    expect(planBlock(detail({ goal: null }), series([]))).toMatchObject({
      kind: 'empty',
      icon: 'target',
      title: 'A plan starts with a goal',
      href: '/clients/c1/goal/new',
    });
  });
  it('the goal well and the dietary groups in order', () => {
    expect(planGoalRows(detail(), TODAY)).toEqual([
      { label: 'Objective', value: 'Lose weight' },
      { label: 'Pace', value: 'Standard, 0.5 kg a week' },
      { label: 'Start', value: '88.0 kg, 1 Oct' },
      { label: 'Target', value: '78.0 kg' },
      { label: 'Activity', value: 'Moderate' },
    ]);
    expect(planGoalRows(detail({ goal: null }), TODAY)).toBeNull();
    const groups = planDietGroups(
      detail({
        dietaryProfile: {
          id: 'd',
          version: 1,
          restrictions: [
            { type: 'PREFERRED', code: 'chicken' },
            { type: 'ALLERGY_SEVERE', code: 'allergen:peanuts' },
            { type: 'DISLIKE', code: 'okra' },
          ],
        } as never,
      }),
    );
    expect(groups.map((g) => [g.label, g.tags])).toEqual([
      ['Severe allergy, kept out of every plan', ['Peanuts']],
      ['Restrictions', ['Okra']],
      ['Prefers', ['Chicken']],
    ]);
    expect(planDietGroups(detail())).toEqual([]);
  });
});
