import { describe, expect, it, vi } from 'vitest';
import type { PlanItem, PlanMeal, PlanResult, PlanWithItems } from '@gymos/contracts';
import { versionAdherence, versionChart, versionFacts, versionMeals } from './plan-deck-version';

vi.mock('@gymos/ui', async () => await import('../../../../ui/src/glass-deck/gd-chart-model'));

const NOW = new Date('2026-09-10T09:00:00');

describe('versionAdherence (O677)', () => {
  const ratings = (n: number) => Array.from({ length: n }, (_, i) => (i % 5) + 1);
  it('shows every rating up to 12, and the newest 12 of more, and says so', () => {
    expect(versionAdherence(ratings(12))).toEqual({
      heading: 'Adherence at each check-in, out of 5',
      bars: ratings(12),
    });
    expect(versionAdherence(ratings(13))).toEqual({
      heading: 'Adherence at the last 12 check-ins, out of 5',
      bars: ratings(13).slice(1),
    });
  });
});

const pace = (kgPerWeek: number) => ({
  kgPerWeek,
  lowKgPerWeek: kgPerWeek - 0.2,
  highKgPerWeek: kgPerWeek + 0.2,
  marginKgPerWeek: 0.2,
});
const result = (over: Partial<PlanResult> = {}): PlanResult => ({
  planId: 'p2',
  version: 2,
  from: '2026-07-02',
  to: '2026-08-06',
  weeks: 5,
  weeklyChangeKg: -0.3,
  progress: { change: { changeKg: -1.5, days: 35, weighIns: 3 }, pace: pace(-0.3) },
  enoughData: true,
  tooEarlyToTell: false,
  rapidLoss: false,
  goal: { preset: 'LOSE', rate: 'STANDARD', expectedWeeklyDeltaKg: -0.5, estimated: false },
  checkIns: { done: 5, expected: 5 },
  adherence: 3,
  weighIns: [
    { date: '2026-07-02', weightKg: 84.9 },
    { date: '2026-07-20', weightKg: 84.1 },
    { date: '2026-08-06', weightKg: 83.4 },
  ],
  ratings: [3, 2, 4],
  ...over,
});
const facts = (over: Partial<PlanResult> = {}, unit: 'kg' | 'lb' = 'kg') =>
  versionFacts(result(over), unit).map((f) => [f.label, f.value.replaceAll('\u00a0', ' ')]);

describe("the version panel's rows (5.11.1)", () => {
  it('keeps each weight and pace on one line with its unit', () => {
    const values = versionFacts(result(), 'kg').map((f) => f.value);
    expect(values).toContain('1.5\u00a0kg down in 35 days');
    expect(values).toContain('Losing about 0.3\u00a0kg a week');
    expect(values).toContain('0.50\u00a0kg a week down');
  });
  it('goal, change, pace, range, planned and check-ins, in that order', () => {
    expect(facts()).toEqual([
      ['Goal', 'Weight loss'],
      ['Change', '1.5 kg down in 35 days'],
      ['Pace', 'Losing about 0.3 kg a week'],
      ['Range', 'Between 0.1 and 0.5'],
      ['Planned', '0.50 kg a week down'],
      ['Check-ins done', '5 of 5'],
    ]);
  });
  it('nothing to compare yet (O647)', () => {
    expect(facts({ progress: { change: null, pace: null }, enoughData: false })).toEqual([
      ['Goal', 'Weight loss'],
      ['Change', 'Not enough weigh-ins yet'],
      ['Pace', 'Shows from 3 weigh-ins over 13 days'],
      ['Planned', '0.50 kg a week down'],
      ['Check-ins done', '5 of 5'],
    ]);
  });
  it('an early pace says so in its range', () => {
    expect(facts({ enoughData: false, tooEarlyToTell: true })).toContainEqual([
      'Range',
      'Between 0.1 and 0.5. Early estimate',
    ]);
  });
  it('too early to tell is a row with no name (O647)', () => {
    const line = 'Too early to tell from no change. Weighing in more often makes it clear sooner.';
    expect(facts({ tooEarlyToTell: true })[4]).toEqual(['', line]);
    expect(facts({ enoughData: false, tooEarlyToTell: true }).flat()).not.toContain(line);
  });
  it('a rapid loss is flagged after the goal', () => {
    expect(versionFacts(result({ rapidLoss: true }), 'kg')[1]).toEqual({
      label: 'Warning',
      value: 'Rapid weight loss',
      flag: true,
    });
  });
  it('a pace worked out later is planned "about" (O665)', () => {
    const goal = {
      preset: 'LOSE',
      rate: 'STANDARD',
      expectedWeeklyDeltaKg: -0.45,
      estimated: true,
    } as const;
    expect(facts({ goal })).toContainEqual(['Planned', 'About 0.45 kg a week down']);
    expect(facts({ goal: { ...goal, expectedWeeklyDeltaKg: 0 } })).toContainEqual([
      'Planned',
      'Hold weight',
    ]);
  });
  it('a held weight, a version without a goal, and pounds', () => {
    const goal = {
      preset: 'MAINTAIN',
      rate: 'STANDARD',
      expectedWeeklyDeltaKg: 0,
      estimated: false,
    } as const;
    expect(facts({ goal })).toContainEqual(['Planned', 'Hold weight']);
    expect(facts({ goal })[0]).toEqual(['Goal', 'Maintenance']);
    expect(facts({ goal: null }).map(([label]) => label)).toEqual([
      'Change',
      'Pace',
      'Range',
      'Check-ins done',
    ]);
    expect(facts({}, 'lb')[1]).toEqual(['Change', '3.3 lb down in 35 days']);
  });
});

describe("the version panel's plot (5.11.1, shared 9.18)", () => {
  it('is named with its dates, weights and the planned pace', () => {
    const chart = versionChart(result(), 'kg', NOW);
    expect(chart?.model?.name).toBe(
      'Weight over the last 3 weigh-ins, 2 Jul to 6 Aug: 84.9 to 83.4 kilograms, against the planned pace',
    );
    expect(chart?.model?.pace).toBeDefined();
    expect(chart?.legend).toBe('84.9 to 83.4\u00a0kg');
  });
  it('a version without a goal has no planned pace', () => {
    const chart = versionChart(result({ goal: null }), 'lb', NOW);
    expect(chart?.model?.name).toMatch(/187\.2 to 183\.9 pounds$/);
    expect(chart?.model?.pace).toBeUndefined();
  });
  it('weigh-ins on one day only are not drawn', () => {
    const oneDay = [84.9, 84.5].map((weightKg) => ({ date: '2026-07-02', weightKg }));
    expect(versionChart(result({ weighIns: oneDay }), 'kg', NOW)).toBeNull();
  });
  it('under two weigh-ins there is no plot and no legend', () => {
    const one = versionChart(result({ weighIns: result().weighIns.slice(0, 1) }), 'kg', NOW);
    expect(one).toEqual({ model: null, legend: null, weighIns: [{ kg: 84.9, date: '2 Jul' }] });
  });
});

describe('what the client ate (5.11)', () => {
  const historicalVersion: PlanWithItems['plan'] = {
    id: 'p2',
    clientId: 'c1',
    generationId: 'g2',
    version: 2,
    title: null,
    status: 'SUPERSEDED',
    targets: { kcal: 1890, proteinG: 150, carbsG: 160, fatG: 72, fiberG: 28 },
    publishedAt: '2026-07-02T09:00:00+05:00',
    createdAt: '2026-07-01T09:00:00+05:00',
    mealCount: 4,
    checkIn: null,
    startedFrom: null,
  };
  const item = (mealIndex: number, day: number, position: number, foodName: string): PlanItem => ({
    id: `${mealIndex}${day}${position}`,
    mealIndex,
    mealSlot: mealIndex === 0 ? 'breakfast' : 'lunch',
    mealName: mealIndex === 0 ? 'Breakfast' : 'Lunch',
    day,
    position,
    foodName,
    foodId: `f-${foodName}`,
    portionGrams: 100,
    amount: 100,
    unit: { name: 'g', grams: 1, step: 10, max: null, maxGrams: null },
    macros: { kcal: 100, proteinG: 1, fatG: 1, carbsG: 1 },
    macrosSource: 'food_db',
    prepNotes: null,
  });
  it('one row per meal, one line per option, letters in order over a gap', () => {
    const plan: PlanWithItems = {
      plan: historicalVersion,
      meals: [],
      items: [
        item(1, 3, 0, 'Lentils'),
        item(0, 1, 1, 'Milk'),
        item(0, 1, 0, 'Oats'),
        item(1, 1, 0, 'Rice'),
      ],
    };
    expect(versionMeals(plan)).toEqual([
      { key: '0', label: 'Breakfast', lines: ['A: 100\u00a0g Oats, 100\u00a0g Milk'] },
      { key: '1', label: 'Lunch', lines: ['A: 100\u00a0g Rice', 'B: 100\u00a0g Lentils'] },
    ]);
  });
  it('two snacks are named as on the plan (O813)', () => {
    const at = (mealIndex: number, mealSlot: PlanMeal['mealSlot']): PlanMeal => ({
      mealIndex,
      mealSlot,
      share: 0.25,
      aboutKcal: 200,
    });
    const meals = [at(0, 'breakfast'), at(1, 'snack'), at(2, 'lunch'), at(3, 'snack')];
    const plan: PlanWithItems = { plan: historicalVersion, items: [], meals };
    expect(versionMeals(plan).map((x) => x.label)).toEqual([
      'Breakfast',
      'Morning snack',
      'Lunch',
      'Afternoon snack',
    ]);
  });
});
