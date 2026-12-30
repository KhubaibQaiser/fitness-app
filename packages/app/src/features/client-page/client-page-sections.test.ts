import { describe, expect, it } from 'vitest';
import type { ClientDetail, Goal, ProgressEvent, ProgressSeries } from '@gymos/contracts';
import { chartCaption, chartRanges, clientPageChart, weighInsSinceGoal } from './client-page-chart';
import { planBlock, planDietGroups, planGoalRows } from './client-page-plan';
import { progressVitals as vitals } from './client-page-progress-fixture';

const TODAY = '2026-12-10';
const KG = { weight: 'kg', height: 'cm', length: 'cm' } as const;
const LB = { weight: 'lb', height: 'ft_in', length: 'in' } as const;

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

/** Eleven weekly weigh-ins from 88 on the goal's start down 0.5 a week: on the planned path. */
const onPath = Array.from({ length: 11 }, (_, i) =>
  vitals(new Date(Date.UTC(2026, 9, 1 + i * 7)).toISOString().slice(0, 10), 88 - 0.5 * i),
);
const series = (events: ProgressEvent[], g: Goal | null = goal()): ProgressSeries => ({
  today: TODAY,
  goal: g,
  events,
});

const detail = (over: Partial<ClientDetail> = {}): ClientDetail => ({
  client: {
    id: 'c1',
    name: 'Demo',
    sex: 'F',
    activityLevel: 1.55,
    intake: null,
    dob: null,
    phone: null,
    email: null,
    heightCm: null,
    medicalFlags: null,
    status: 'active',
    createdAt: '2026-10-01',
  },
  goal: goal(),
  latestWeightKg: 83,
  goalProgressPct: 50,
  status: null,
  dietaryProfile: null,
  plans: [],
  recentCheckIns: [],
  ...over,
});

type Plan = ClientDetail['plans'][number];
const plan = (status: Plan['status'], version: number, id = `p${version}`): Plan => ({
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
    const m = clientPageChart(series(events, null), 'recent', KG);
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
  it.each([
    {
      name: 'two weights on the last day',
      weights: [85, 88, 90, 80],
      days: ['2026-12-01', '2026-12-05', '2026-12-10', '2026-12-10'],
      ends: [85, 80],
    },
    {
      name: 'three weights on the last day',
      weights: [85, 90, 70, 80],
      days: ['2026-12-01', '2026-12-10', '2026-12-10', '2026-12-10'],
      ends: [85, 80],
    },
    {
      name: 'only that day',
      weights: [90, 80],
      days: ['2026-12-10', '2026-12-10'],
      ends: [80, 80],
    },
    {
      name: 'two weights on the first day',
      weights: [90, 80, 78],
      days: ['2026-12-01', '2026-12-01', '2026-12-10'],
      ends: [80, 78],
    },
  ])('follows the weight entered last within a day: $name (O671)', ({ weights, days, ends }) => {
    const m = clientPageChart(
      series(
        weights.map((kg, i) => vitals(days[i] ?? '', kg)),
        null,
      ),
      'recent',
      KG,
    );
    if (!m) throw new Error('no chart');
    const kgAt = (y: number) => m.scale.lo + (1 - (y - 8) / 84) * m.scale.span;
    expect(kgAt(m.line[0]?.[1] ?? 0)).toBeCloseTo(ends[0] ?? 0);
    expect(kgAt(m.line.at(-1)?.[1] ?? 0)).toBeCloseTo(ends[1] ?? 0);
    expect(m.line.at(-1)).toEqual(m.dot);
    expect(m.name).toContain(`: ${ends[0]?.toFixed(1)} kg to ${ends[1]?.toFixed(1)} kg, lowest`);
  });
  it('draws the goal line on Overview only when the target is near the data, stretching the scale to it', () => {
    const events = [vitals('2026-12-01', 84), vitals('2026-12-10', 83)];
    const near = clientPageChart(series(events, goal({ targetWeightKg: 82 })), 'recent', KG);
    expect(near?.goalOpacity).toBe(1);
    expect(near?.scale.lo).toBe(82);
    expect(near?.goalLabel).toBe('Goal 82.0 kg');
    const far = clientPageChart(series(events), 'recent', KG);
    expect(far?.goalOpacity).toBe(0);
    expect(far?.scale.lo).toBe(83);
    // Not drawn, the goal line is parked on the end dot so it never reaches outside the plot.
    expect(far?.goalY).toBe(far?.dot[1]);
  });
  it('keeps the last 8 on Recent, every weigh-in on All, and those since the goal on Goal', () => {
    const early = [vitals('2026-09-01', 90), vitals('2026-09-15', 89)];
    const all = [...early, ...onPath];
    expect(clientPageChart(series(all), 'recent', KG)?.dates).toHaveLength(8);
    expect(clientPageChart(series(all), 'all', KG)?.dates).toHaveLength(13);
    expect(clientPageChart(series(all), 'goal', KG)?.dates).toHaveLength(11);
  });
  it('none under two weigh-ins (the shared no-data plot instead)', () => {
    expect(clientPageChart(series([vitals('2026-12-10', 83)]), 'recent', KG)).toBeNull();
    expect(clientPageChart(series([]), 'recent', KG)).toBeNull();
  });
  it('counts weigh-ins since the goal began, and offers Goal only from two', () => {
    const before = [vitals('2026-09-20', 90), vitals('2026-09-25', 89), vitals('2026-09-28', 89)];
    const s1 = series([...before, vitals('2026-10-05', 87)]);
    expect(weighInsSinceGoal(s1)).toBe(1);
    expect(chartRanges(4, weighInsSinceGoal(s1)).map((r) => r.id)).toEqual(['recent', 'all']);
    const s2 = series([...before, vitals('2026-10-05', 87), vitals('2026-10-12', 86)]);
    expect(weighInsSinceGoal(s2)).toBe(2);
    expect(chartRanges(5, weighInsSinceGoal(s2)).map((r) => r.id)).toContain('goal');
    expect(weighInsSinceGoal(series(before, null))).toBe(0);
  });
  it('names the Overview plot with its range, lows and highs and the goal', () => {
    const m = clientPageChart(series(onPath), 'recent', KG);
    expect(m?.name).toBe(
      '8 weigh-ins from Thu 22 Oct to today: 86.5 kg to 83.0 kg, lowest 83.0 kg, highest 86.5 kg. The goal is 78.0 kg.',
    );
  });
  it("speaks and scales in the coach's pounds, with the same drawing (O696)", () => {
    const events = [vitals('2026-12-01', 84), vitals('2026-12-10', 83)];
    const near = series(events, goal({ targetWeightKg: 82 }));
    const kg = clientPageChart(near, 'recent', KG);
    const lb = clientPageChart(near, 'recent', LB);
    expect(lb?.goalLabel).toBe('Goal 180.8 lb');
    expect(lb?.name).toBe(
      '2 weigh-ins from Tue 1 Dec to today: 185.2 lb to 183.0 lb, lowest 183.0 lb, highest 185.2 lb. The goal is 180.8 lb.',
    );
    expect(lb?.scale.lo).toBeCloseTo(180.78, 2);
    expect(lb?.scale.span).toBeCloseTo(4.41, 2);
    expect(lb?.line).toEqual(kg?.line);
    expect(lb?.goalY).toBe(kg?.goalY);
  });
  it('captions and ranges', () => {
    expect(chartCaption('recent', 5)).toBe('Last 5 weigh-ins');
    expect(chartCaption('recent', 20)).toBe('Last 8 weigh-ins');
    expect(chartCaption('goal', 20)).toBe('Since the goal began');
    expect(chartCaption('all', 20)).toBe('All weigh-ins');
    expect(chartRanges(3, 2).map((r) => r.id)).toEqual(['recent', 'goal', 'all']);
    expect(chartRanges(3, 1).map((r) => r.id)).toEqual(['recent', 'all']);
    expect(chartRanges(2, 5)).toEqual([]);
  });
});

describe('Plan (design 5.9)', () => {
  it('a published plan: version, chip, since, kcal with a comma, the engine’s grams, the open action', () => {
    const b = planBlock(
      detail({ plans: [plan('PUBLISHED', 3)] }),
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
      // Plan v5, 17.1 (O415).
      action: { label: 'View plan', primary: false },
      href: '/clients/c1/plan',
    });
    expect(b.macros.map((m) => m.grams)).toEqual([150, 210, 70]);
    expect(b.barName).toBe(
      "Split of the macros' energy: protein 29 percent, carbohydrate 41 percent, fat 30 percent",
    );
  });
  it('a draft says the live version stays; needs review warns', () => {
    const draft = planBlock(
      detail({ plans: [plan('DRAFT', 4), plan('PUBLISHED', 3)] }),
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
    expect(planBlock(detail({ plans: [plan('NEEDS_REVIEW', 2)] }), series([]))).toMatchObject({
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
    expect(planGoalRows(detail(), TODAY, KG)).toEqual([
      { label: 'Objective', value: 'Lose weight' },
      { label: 'Pace', value: 'Standard, 0.5 kg a week' },
      { label: 'Start', value: '88.0 kg, 1 Oct' },
      { label: 'Target', value: '78.0 kg' },
      { label: 'Activity', value: 'Moderate' },
    ]);
    expect(planGoalRows(detail({ goal: null }), TODAY, KG)).toBeNull();
    expect(planGoalRows(detail(), TODAY, LB)?.slice(1, 4)).toEqual([
      { label: 'Pace', value: 'Standard, 1.1 lb a week' },
      { label: 'Start', value: '194.0 lb, 1 Oct' },
      { label: 'Target', value: '172.0 lb' },
    ]);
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
        },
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
