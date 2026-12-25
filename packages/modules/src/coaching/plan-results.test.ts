import { DateTime } from 'luxon';
import { describe, expect, it } from 'vitest';
import { isoDate } from '@gymos/db';
import { planGoalOf, planResults, type PlanGoal } from './plan-results';
import {
  type ProgressCheckIn,
  type ProgressEvent,
  type ProgressPlanPublished,
  type ProgressVitals,
} from './progress';

const LOSE: PlanGoal = {
  preset: 'LOSE',
  rate: 'STANDARD',
  expectedWeeklyDeltaKg: -0.5,
  estimated: false,
};
const GAIN: PlanGoal = {
  preset: 'GAIN',
  rate: 'STANDARD',
  expectedWeeklyDeltaKg: 0.25,
  estimated: true,
};

const published = (version: number, date: string): ProgressPlanPublished => ({
  kind: 'PLAN_PUBLISHED',
  id: `plan-${version}`,
  version,
  status: 'SUPERSEDED',
  publishedAt: `${date}T09:00:00.000Z`,
  date,
});

const checkIn = (
  date: string,
  weightKg: number | null,
  adherenceRating: number | null = 4,
  status: ProgressCheckIn['status'] = 'COMPLETED',
  completedAt: string | null = null,
): ProgressCheckIn => ({
  kind: 'CHECK_IN',
  id: `check-in-${date}`,
  goalId: 'goal',
  date,
  status,
  completedAt,
  weightKg,
  changeKg: null,
  adherenceRating,
  verdict: null,
  verdictReasons: null,
  coachNotes: null,
});

const weighIn = (date: string, weightKg: number | null): ProgressVitals => ({
  kind: 'VITALS',
  id: `vitals-${date}`,
  date,
  recordedAt: `${date}T08:00:00.000Z`,
  weightKg,
  bodyFatPct: null,
  muscleMassKg: null,
  chestCm: null,
  waistCm: null,
  hipCm: null,
  armCm: null,
  armLeftCm: null,
  armRightCm: null,
  thighCm: null,
  thighLeftCm: null,
  thighRightCm: null,
  restingHr: null,
  bpSystolic: null,
  bpDiastolic: null,
  notes: null,
});

const day = (start: string, days: number) => isoDate(DateTime.fromISO(start).plus({ days }));

const resultsOf = (
  events: ProgressEvent[],
  today: string,
  goals: [string, PlanGoal][] = [
    ['plan-1', LOSE],
    ['plan-2', GAIN],
  ],
) => planResults({ today, events }, 'Asia/Karachi', new Map(goals));

describe('planResults', () => {
  it("gives each version its own dates, weight change, check-ins and the goal it was made from, whatever today's goal is", () => {
    const events = [
      published(1, '2026-07-02'),
      weighIn('2026-07-02', 90),
      ...[1, 2, 3, 4, 5].map((week) =>
        checkIn(day('2026-07-02', week * 7), 90 - week * 0.5, week === 5 ? 5 : 4),
      ),
      published(2, '2026-08-06'),
      ...[1, 2, 3, 4].map((week) => checkIn(day('2026-08-06', week * 7), 87.5 + week * 0.25, 3)),
    ];
    const [live, first] = resultsOf(events, '2026-09-05');

    expect(first).toMatchObject({
      planId: 'plan-1',
      version: 1,
      from: '2026-07-02',
      to: '2026-08-06',
      weeks: 5,
      goal: LOSE,
      checkIns: { done: 5, expected: 5 },
      adherence: 4.2,
    });
    expect(first?.weeklyChangeKg).toBeLessThan(0);
    expect(live).toMatchObject({
      planId: 'plan-2',
      version: 2,
      from: '2026-08-06',
      to: null,
      weeks: 4,
      goal: GAIN,
      checkIns: { done: 4, expected: 4 },
      adherence: 3,
    });
    expect(live?.weeklyChangeKg).toBeGreaterThan(0);
  });

  it('takes the line through the weigh-ins as a check-in does', () => {
    const weights = [80, 80, 76, 80];
    const events = [
      published(1, '2026-07-01'),
      ...weights.map((kg, week) => weighIn(day('2026-07-01', week * 7), kg)),
    ];
    expect(resultsOf(events, '2026-07-22')[0]?.weeklyChangeKg).toBe(-0.4);
  });

  it.each([
    ['three weigh-ins over 21 days', [0, 10, 21], null],
    ['four weigh-ins over 19 days', [0, 6, 12, 19], null],
    ['four weigh-ins over 20 days', [0, 6, 12, 20], 0],
  ])('%s', (_name, days, expected) => {
    const events = [
      published(1, '2026-07-01'),
      ...days.map((after) => weighIn(day('2026-07-01', after), 80)),
      weighIn('2026-07-02', null),
    ];
    expect(resultsOf(events, '2026-07-30')[0]?.weeklyChangeKg).toBe(expected);
  });

  it("reads each version's own weigh-ins, and against its own goal", () => {
    const events = [
      published(1, '2026-07-01'),
      ...[80, 79.9, 79.8, 79.7].map((kg, week) => weighIn(day('2026-07-01', week * 7), kg)),
      published(2, '2026-07-22'),
      ...[79.9, 80.1].map((kg, week) => weighIn(day('2026-07-29', week * 7), kg)),
    ];
    const steep = { ...LOSE, expectedWeeklyDeltaKg: -0.3 };
    const [second, first] = resultsOf(events, '2026-08-06', [
      ['plan-1', steep],
      ['plan-2', GAIN],
    ]);
    expect(first).toMatchObject({
      progress: { change: { changeKg: -0.3, days: 21, weighIns: 4 }, pace: { kgPerWeek: -0.1 } },
      enoughData: true,
      tooEarlyToTell: true,
    });
    expect(second).toMatchObject({
      progress: { change: { changeKg: 0.4, days: 14, weighIns: 3 } },
      enoughData: false,
      tooEarlyToTell: false,
      weeklyChangeKg: null,
    });
    expect(second?.progress.pace?.kgPerWeek).toBe(0.2);
  });

  it('sends the weigh-ins it read and the rating of each check-in, oldest first', () => {
    const events = [
      published(1, '2026-07-02'),
      checkIn('2026-07-09', 90, 4),
      weighIn('2026-07-11', 89.4),
      checkIn('2026-07-16', null, 2),
      checkIn('2026-07-23', 89, null),
      published(2, '2026-07-23'),
      weighIn('2026-07-25', 88.5),
    ];
    const [live, first] = resultsOf(events, '2026-07-30');
    expect(first?.weighIns).toEqual([
      { date: '2026-07-09', weightKg: 90 },
      { date: '2026-07-11', weightKg: 89.4 },
      { date: '2026-07-23', weightKg: 89 },
    ]);
    expect(first?.ratings).toEqual([4, 2]);
    expect(live?.weighIns).toEqual([
      { date: '2026-07-23', weightKg: 89 },
      { date: '2026-07-25', weightKg: 88.5 },
    ]);
    expect(live?.ratings).toEqual([]);
  });
  it('counts a weigh-in on the day of a change for both versions, and one outside for neither', () => {
    const events = [
      weighIn('2026-06-20', 200),
      published(1, '2026-07-01'),
      ...[0, 7, 14, 21].map((after) => weighIn(day('2026-07-01', after), 80)),
      published(2, '2026-07-22'),
      ...[7, 14, 21].map((after) => weighIn(day('2026-07-22', after), 80)),
    ];
    const results = resultsOf(events, '2026-08-12');
    expect(results.map((r) => r.weeklyChangeKg)).toEqual([0, 0]);
  });

  it('gives the check-in on the day of a change to the version it reports on', () => {
    const events = [
      published(1, '2026-07-01'),
      checkIn('2026-07-08', 80, 2),
      published(2, '2026-07-08'),
      checkIn('2026-07-15', 80, 5),
    ];
    const [second, first] = resultsOf(events, '2026-07-16');
    expect(first).toMatchObject({ checkIns: { done: 1, expected: 1 }, adherence: 2 });
    expect(second).toMatchObject({ checkIns: { done: 1, expected: 1 }, adherence: 5 });
  });

  it('gives a check-in done before its day to the version it was done under', () => {
    const events = [
      published(1, '2026-07-01'),
      ...[80, 79.5, 79].map((kg, week) => weighIn(day('2026-07-01', week * 7), kg)),
      published(2, '2026-07-21'),
      checkIn('2026-07-23', 78.5, 2, 'COMPLETED', '2026-07-20T20:00:00.000Z'),
    ];
    const [second, first] = resultsOf(events, '2026-07-24');
    expect(first).toMatchObject({ checkIns: { done: 1, expected: 2 }, adherence: 2 });
    expect(first?.weeklyChangeKg).not.toBeNull();
    expect(second).toMatchObject({ checkIns: { done: 0, expected: 0 }, adherence: null });
  });

  it('keeps a check-in done late on its own day', () => {
    const events = [
      published(1, '2026-07-01'),
      checkIn('2026-07-08', 80, 2, 'COMPLETED', '2026-07-12T09:00:00.000Z'),
      published(2, '2026-07-10'),
    ];
    const [second, first] = resultsOf(events, '2026-07-16');
    expect(first).toMatchObject({ checkIns: { done: 1 }, adherence: 2 });
    expect(second).toMatchObject({ checkIns: { done: 0 }, adherence: null });
  });

  it('expects one check-in a week and counts only the completed ones', () => {
    const events = [
      published(1, '2026-07-01'),
      checkIn('2026-07-08', 80, null),
      checkIn('2026-07-15', null, null, 'SKIPPED'),
      checkIn('2026-07-22', null, null, 'DUE'),
    ];
    expect(resultsOf(events, '2026-07-29')[0]).toMatchObject({
      weeks: 4,
      checkIns: { done: 1, expected: 4 },
      adherence: null,
    });
  });

  it('never expects fewer check-ins than were done', () => {
    const events = [published(1, '2026-07-01'), checkIn('2026-07-03', 80, 4)];
    expect(resultsOf(events, '2026-07-04')[0]).toMatchObject({
      weeks: 0,
      checkIns: { done: 1, expected: 1 },
    });
  });

  it('has no goal for a version without one, and nothing for a client never given a plan', () => {
    expect(resultsOf([published(1, '2026-07-01')], '2026-07-02', [])[0]?.goal).toBeNull();
    expect(resultsOf([checkIn('2026-07-08', 80)], '2026-07-09')).toEqual([]);
  });
});

describe('planGoalOf', () => {
  const targets = { kcal: 2000, proteinG: 150, fatG: 60, carbsG: 200, fiberG: 30 };

  it('takes the weekly figure stored with the plan', () => {
    expect(
      planGoalOf(
        { preset: 'LOSE', rate: 'STANDARD', targets, expectedWeeklyDeltaKg: -0.42 },
        undefined,
      ),
    ).toEqual({
      preset: 'LOSE',
      rate: 'STANDARD',
      expectedWeeklyDeltaKg: -0.42,
      estimated: false,
    });
  });

  it("works an older plan's figure out from its goal type, its speed and its calories", () => {
    expect(planGoalOf({ preset: 'LOSE', rate: 'STANDARD', targets }, undefined)).toEqual({
      preset: 'LOSE',
      rate: 'STANDARD',
      expectedWeeklyDeltaKg: -0.45,
      estimated: true,
    });
    expect(
      planGoalOf({ preset: 'MAINTAIN', rate: 'STANDARD', targets }, undefined)
        ?.expectedWeeklyDeltaKg,
    ).toBe(0);
  });

  it("uses the workspace's own speed for an older plan when it has one", () => {
    expect(
      planGoalOf(
        { preset: 'LOSE', rate: 'STANDARD', targets },
        { nutrition: { weeklyDeltaKg: { LOSE: { STANDARD: -0.7 } } } },
      ),
    ).toMatchObject({ expectedWeeklyDeltaKg: -0.7, estimated: true });
  });

  it('is null when the plan stored no goal', () => {
    expect(planGoalOf({}, undefined)).toBeNull();
    expect(planGoalOf(null, undefined)).toBeNull();
  });
});
