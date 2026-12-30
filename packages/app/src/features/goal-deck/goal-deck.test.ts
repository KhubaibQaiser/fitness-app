import { describe, expect, it } from 'vitest';
import type { ClientDetail } from '@gymos/contracts';
import { targetWeightFloors } from '@gymos/core/nutrition';
import type { VitalUnits } from '../../lib/vital-reading';
import { goalFigures } from './goal-deck-figures';
import { goalFileBanners, goalPaceBanners, goalTargetBanners } from './goal-deck-safety';
import {
  goalChanged,
  goalPayload,
  goalProblems,
  goalStart,
  startWeightSource,
  type GoalValues,
} from './goal-deck-values';

const KG = { weight: 'kg', length: 'cm' } as const;
const LB = { weight: 'lb', length: 'in' } as const;
const client: ClientDetail['client'] = {
  id: 'c1',
  name: 'Demo Client',
  sex: 'F',
  dob: '1994-03-12',
  phone: null,
  email: null,
  heightCm: 165,
  activityLevel: 1.375,
  medicalFlags: null,
  intake: null,
  status: 'active',
  createdAt: '2026-09-14T08:00:00Z',
};
const goal: NonNullable<ClientDetail['goal']> = {
  id: 'g1',
  preset: 'LOSE',
  rate: 'STANDARD',
  startDate: '2026-12-13',
  startWeightKg: 80,
  targetWeightKg: 68,
  targetDate: null,
  expectedWeeklyDeltaKg: -0.5,
  targetKcal: null,
  initialTargets: null,
  tdeeEstimate: null,
  checkinWeekday: 1,
  status: 'ACTIVE',
};
const detail = (over: Partial<ClientDetail> = {}): ClientDetail => ({
  client,
  goal,
  latestWeightKg: 78,
  goalProgressPct: null,
  status: null,
  dietaryProfile: null,
  plans: [],
  recentCheckIns: [],
  ...over,
});
const values = (over: Partial<GoalValues> = {}): GoalValues => ({
  activity: '1.375',
  preset: 'LOSE',
  rate: 'STANDARD',
  targetKcal: null,
  target: '68',
  start: '78',
  ...over,
});
const figures = (over: Partial<GoalValues> = {}, who = client) =>
  goalFigures(who, values(over), 78, 68, undefined);
const titles = (over: Partial<GoalValues>) => {
  const f = figures(over);
  return goalPaceBanners(f.preview, f.pace?.sexFloorKcal).map((b) => [b.tone, b.title]);
};

describe('what the goal form opens with', () => {
  it('has no goal chosen when there is none on file, and the latest weight as the start', () => {
    const { values: v } = goalStart(detail({ goal: null }), undefined, KG);
    expect(v).toMatchObject({ preset: null, target: '', start: '78', activity: '1.375' });
  });
  it('has the goal on file, with its own start weight', () => {
    expect(goalStart(detail(), undefined, KG).values).toMatchObject({
      preset: 'LOSE',
      start: '80',
      target: '68',
    });
  });
  it('assumes no activity level', () => {
    const none = detail({ client: { ...client, activityLevel: null } });
    expect(goalStart(none, undefined, KG).values.activity).toBeNull();
  });
  it('sends back the exact weights on file when pounds are shown and nothing was typed', () => {
    const start = goalStart(detail(), undefined, LB);
    expect(goalPayload(start.values, start, LB)).toMatchObject({
      startWeightKg: 80,
      targetWeightKg: 68,
    });
    expect(goalChanged(start.values, start.values)).toBe(false);
  });
  it('names where the start weight comes from', () => {
    const latest = { value: 78, day: '2026-12-13' };
    expect(startWeightSource(78, undefined, latest, '2026-12-23')).toBe('Latest reading, 13 Dec');
    expect(startWeightSource(80, 80, latest, '2026-12-23')).toBe('From the current goal');
    expect(startWeightSource(78, undefined, undefined, '2026-12-23')).toBe('From intake');
  });
});

describe('the problems', () => {
  it('lists each in the order of the form, in the unit shown', () => {
    const start = goalStart(detail({ goal: null }), undefined, LB);
    const p = goalProblems({ ...start.values, start: '2' }, start, LB, null);
    expect(p.first).toBe('goal');
    expect(p.alert).toBe(
      '3 problems. Choose a goal. Enter a target weight between 45 and 881 lb. Enter a start weight between 45 and 881 lb.',
    );
  });
});

describe('a low target weight (O594, O599)', () => {
  const floors = targetWeightFloors(165, '1994-03-12', '2026-12-24');
  const start = goalStart(detail(), undefined, KG);
  const problem = (target: string, from = start, units: VitalUnits = KG) =>
    goalProblems({ ...values(), target }, from, units, floors);

  it('is refused under BMI 16, by the weight the coach can enter', () => {
    const p = problem('43.5');
    expect(p.first).toBe('target');
    expect(p.errors.target?.replaceAll('\u00a0', ' ')).toBe(
      'Enter 43.6 kg or more. Less is dangerously low for this height.',
    );
    expect(p.alert).toBe(p.errors.target);
    expect(problem('43.6').errors).toEqual({});
    expect(problem('96', start, LB).errors.target).toContain('96.1');
    expect(problem('96.1', start, LB).errors).toEqual({});
  });

  it('is refused when the low target was on file and something else changed', () => {
    const old = goalStart(detail({ goal: { ...goal, targetWeightKg: 40 } }), undefined, KG);
    expect(goalProblems({ ...old.values, rate: 'AGGRESSIVE' }, old, KG, floors).first).toBe(
      'target',
    );
  });

  it('warns from BMI 16 up to 18.5', () => {
    const said = (kg: number | null) =>
      goalTargetBanners(kg, floors, KG).map((b) => [b.title, b.sentence.replaceAll('\u00a0', ' ')]);
    expect(said(45)).toEqual([
      [
        'Target weight is in the underweight range',
        'Under 50.4 kg counts as underweight at this height. Use clinical judgment.',
      ],
    ]);
    for (const kg of [null, 43.5, 50.4]) expect(said(kg)).toEqual([]);
    expect(goalTargetBanners(30, null, KG)).toEqual([]);
  });
});

describe('nutrition safety', () => {
  it('shows no figure at all without a real age', () => {
    for (const dob of [null, '2999-01-01', 'soon'])
      expect(figures({}, { ...client, dob })).toEqual({
        pace: null,
        preview: null,
        hint: 'Needs a date of birth.',
      });
  });
  it('warns twice at 1,000 kcal: below the minimum, and beyond the pace', () => {
    expect(titles({ targetKcal: 1000 })).toEqual([
      ['flag', 'Below the 1,200 kcal minimum for this client'],
      ['over', 'Beyond the recommended Aggressive pace'],
    ]);
  });
  it('warns about neither at the suggested pace', () => {
    expect(titles({})).toEqual([]);
  });
  it('says when the pace was limited, and to what', () => {
    const small = figures(
      { rate: 'AGGRESSIVE', activity: '1.2' },
      {
        ...client,
        heightCm: 150,
        dob: '1960-01-01',
      },
    );
    const limited = goalPaceBanners(small.preview, small.pace?.sexFloorKcal);
    expect(limited).toHaveLength(1);
    expect(limited[0]?.title).toMatch(/^Pace limited/);
    expect(limited[0]?.sentence).not.toContain('This pace requested');
  });
  it('shows pregnancy, medical flags and the missing date of birth from the file', () => {
    const all = goalFileBanners(
      { pregnant: true, physicianClearanceRequired: true, conditions: ['Hypertension'] },
      true,
      'Demo',
    );
    expect(all.map((b) => b.title)).toEqual([
      'Pregnancy noted',
      'Physician clearance required',
      'No date of birth on file',
    ]);
    expect(all[1]?.sentence).toBe(
      'Hypertension. Use clinical judgment. GymOS is not medical advice.',
    );
    expect(goalFileBanners(null, false, 'Demo')).toEqual([]);
  });
  it('says Maintain on its own, and Custom once the calories are moved', () => {
    expect(figures({ preset: 'MAINTAIN' }).pace?.label).toBe('Maintain');
    expect(figures({ preset: 'MAINTAIN', targetKcal: 1500 }).pace?.label).toBe('Custom');
  });
});
