import { describe, expect, it } from 'vitest';
import type { PlanResult } from '@gymos/contracts';
import { planResultWords } from './plan-deck-results';

const pace = (kgPerWeek: number) => ({
  kgPerWeek,
  lowKgPerWeek: kgPerWeek - 0.2,
  highKgPerWeek: kgPerWeek + 0.2,
  marginKgPerWeek: 0.2,
});
const result = (over: Partial<PlanResult> = {}): PlanResult => ({
  planId: 'p1',
  version: 1,
  from: '2026-07-01',
  to: null,
  weeks: 5,
  weeklyChangeKg: -0.3,
  progress: { change: { changeKg: -1.5, days: 35, weighIns: 6 }, pace: pace(-0.3) },
  enoughData: true,
  tooEarlyToTell: false,
  rapidLoss: false,
  goal: { preset: 'LOSE', rate: 'STANDARD', expectedWeeklyDeltaKg: -0.5, estimated: false },
  checkIns: { done: 5, expected: 5 },
  adherence: 4,
  weighIns: [],
  ratings: [],
  ...over,
});
const words = (over: Partial<PlanResult> = {}, unit: 'kg' | 'lb' = 'kg') =>
  planResultWords(result(over), unit, new Date('2026-09-10T09:00:00')).replaceAll('\u00a0', ' ');
const early = (changeKg: number): Partial<PlanResult> => ({
  progress: { change: { changeKg, days: 7, weighIns: 2 }, pace: null },
  enoughData: false,
});

describe('how a plan version went (design 5.11.1, O496)', () => {
  it('keeps each weight, pace and date on one line', () => {
    const line = (over: Partial<PlanResult>, unit: 'kg' | 'lb') =>
      planResultWords(result(over), unit, new Date('2026-09-10T09:00:00'));
    expect(line({}, 'kg')).toContain('losing about 0.3\u00a0kg a week');
    expect(line(early(-0.8), 'lb')).toContain('1.8\u00a0lb down in 7 days');
    const weighIns = [{ date: '2026-07-14', weightKg: 84 }];
    expect(line({ weighIns }, 'kg')).toContain('last weigh-in 14\u00a0Jul');
  });
  it('the pace beside the pace its own goal planned, then adherence', () => {
    expect(words()).toBe('losing about 0.3 kg a week, planned 0.50 · adherence 4.0 of 5');
  });
  it('adds the last weigh-in when it is more than 22 days before the end (O676)', () => {
    const on = (date: string, over: Partial<PlanResult> = {}) =>
      words({
        weighIns: [
          { date: '2026-07-02', weightKg: 85 },
          { date, weightKg: 84 },
        ],
        ...over,
      });
    const said = 'losing about 0.3 kg a week, planned 0.50';
    expect(on('2026-08-19')).toBe(`${said} · adherence 4.0 of 5`);
    expect(on('2026-08-18')).toBe(`${said} · last weigh-in 18 Aug · adherence 4.0 of 5`);
    expect(on('2026-07-15', { to: '2026-08-06' })).not.toContain('last weigh-in');
    expect(on('2026-07-14', { to: '2026-08-06' })).toContain(' · last weigh-in 14 Jul · ');
  });
  it('says which way was planned only when the weight goes the other way (O648)', () => {
    const goal = (preset: 'LOSE' | 'GAIN', expectedWeeklyDeltaKg: number) =>
      ({ preset, rate: 'STANDARD', expectedWeeklyDeltaKg, estimated: false }) as const;
    const going = (kg: number, over: Partial<PlanResult>) =>
      words({ progress: { change: null, pace: pace(kg) }, adherence: null, ...over });
    expect(going(0.3, {})).toBe('gaining about 0.3 kg a week, planned 0.50 down');
    expect(going(-0.3, { goal: goal('GAIN', 0.25) })).toBe(
      'losing about 0.3 kg a week, planned 0.25 up',
    );
    expect(going(0.3, { goal: goal('GAIN', 0.25) })).toBe(
      'gaining about 0.3 kg a week, planned 0.25',
    );
  });
  it('a pace worked out later is planned "about" (O665)', () => {
    const goal = {
      preset: 'LOSE',
      rate: 'STANDARD',
      expectedWeeklyDeltaKg: -0.45,
      estimated: true,
    } as const;
    expect(words({ goal, adherence: null })).toBe('losing about 0.3 kg a week, planned about 0.45');
    expect(words({ goal, adherence: null, progress: { change: null, pace: pace(0.3) } })).toBe(
      'gaining about 0.3 kg a week, planned about 0.45 down',
    );
  });
  it('nothing to compare yet', () => {
    expect(words({ progress: { change: null, pace: null }, enoughData: false })).toBe(
      'not enough weigh-ins yet · adherence 4.0 of 5',
    );
  });
  it('the change alone before there is a pace', () => {
    expect(words(early(-0.8))).toBe('0.8 kg down in 7 days · adherence 4.0 of 5');
    expect(words(early(0))).toBe('no change in 7 days · adherence 4.0 of 5');
  });
  it('an early pace says so, with no planned figure', () => {
    expect(words({ enoughData: false })).toBe(
      'losing about 0.3 kg a week, early estimate · adherence 4.0 of 5',
    );
  });
  it('too early to tell', () => {
    expect(words({ tooEarlyToTell: true })).toBe(
      'losing about 0.3 kg a week, too early to tell · adherence 4.0 of 5',
    );
  });
  it('a rapid loss comes first', () => {
    expect(words({ rapidLoss: true, enoughData: false })).toBe(
      'rapid weight loss · losing about 0.3 kg a week, early estimate · adherence 4.0 of 5',
    );
  });
  it('holding, a goal to hold, or no goal: no planned figure', () => {
    const hold = {
      preset: 'MAINTAIN',
      rate: 'STANDARD',
      expectedWeeklyDeltaKg: 0,
      estimated: false,
    } as const;
    expect(words({ goal: hold })).toBe('losing about 0.3 kg a week · adherence 4.0 of 5');
    expect(words({ goal: null })).toBe('losing about 0.3 kg a week · adherence 4.0 of 5');
    expect(words({ progress: { change: null, pace: pace(0) } })).toBe(
      'holding steady · adherence 4.0 of 5',
    );
  });
  it('no rating: the weight alone', () => {
    expect(words({ adherence: null })).toBe('losing about 0.3 kg a week, planned 0.50');
  });
  it("the coach's own unit", () => {
    expect(words({}, 'lb')).toBe('losing about 0.7 lb a week, planned 1.10 · adherence 4.0 of 5');
  });
});
