import { describe, expect, it } from 'vitest';
import type { ClientDetail } from '@gymos/contracts';
import { goalFigures } from './goal-deck-figures';
import { goalFileBanners, goalPaceBanners } from './goal-deck-safety';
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
const client = {
  id: 'c1',
  name: 'Demo Client',
  sex: 'F',
  dob: '1994-03-12',
  heightCm: 165,
  activityLevel: 1.375,
  medicalFlags: null,
} as ClientDetail['client'];
const goal = {
  id: 'g1',
  preset: 'LOSE',
  rate: 'STANDARD',
  startWeightKg: 80,
  targetWeightKg: 68,
  targetKcal: null,
  tdeeEstimate: null,
} as NonNullable<ClientDetail['goal']>;
const detail = (over: Partial<ClientDetail> = {}) =>
  ({ client, goal, latestWeightKg: 78, ...over }) as ClientDetail;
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
    const p = goalProblems({ ...start.values, start: '2' }, start, LB);
    expect(p.first).toBe('goal');
    expect(p.alert).toBe(
      '3 problems. Choose a goal. Enter a target weight between 45 and 881 lb. Enter a start weight between 45 and 881 lb.',
    );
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
