import { describe, expect, it } from 'vitest';
import type { Goal } from '@gymos/contracts';
import { computeTargets } from '@gymos/core/nutrition';
import { ageYearsFromDob } from '../goal-preview';
import { buildPaceControlView } from '../pace-control';
import {
  formatWeeklyChange,
  goalFormTargetKcal,
  isCustomGoalKcal,
  paceLabel,
  paceWord,
  savedGoalPace,
} from './pace';

const MINUS = '−';
const NBSP = ' ';

// Bug 9's client: a Standard goal saved at 31, opened after the 32nd birthday.
const client = { sex: 'M', dob: '1994-03-14', heightCm: 175, activity: 1.55 } as const;
const savedOn = new Date('2026-03-01T09:00:00Z');
const today = new Date('2026-11-30T09:00:00Z');

const saveGoal = (
  rate: Goal['rate'],
  options?: { targetKcal?: number; weeklyDeltaKg?: number },
): Goal => {
  const computed = computeTargets(
    {
      sex: client.sex,
      ageYears: ageOf(client.dob, savedOn),
      heightCm: client.heightCm,
      weightKg: 88,
      activity: client.activity,
    },
    'LOSE',
    rate,
    options,
  );
  if (!computed.ok) throw new Error('fixture goal did not compute');
  // As packages/modules/src/coaching/goals.ts stores it: the resolved kcal on every goal.
  return {
    id: 'g1',
    preset: 'LOSE',
    rate,
    startDate: '2026-03-01',
    startWeightKg: 88,
    targetWeightKg: 80,
    targetDate: null,
    expectedWeeklyDeltaKg: computed.value.expectedWeeklyDeltaKg,
    targetKcal: computed.value.targets.kcal,
    initialTargets: computed.value.targets,
    tdeeEstimate: computed.value.tdee,
    checkinWeekday: 1,
    status: 'ACTIVE',
  };
};

const formView = (goal: Goal, targetKcal: number | null) =>
  buildPaceControlView({
    sex: client.sex,
    ageYears: ageOf(client.dob, today),
    heightCm: client.heightCm,
    weightKg: goal.startWeightKg,
    activity: client.activity,
    preset: goal.preset,
    rate: goal.rate,
    ...(targetKcal !== null ? { targetKcal } : {}),
  });

const ageOf = (dob: string, on: Date): number => {
  const age = ageYearsFromDob(dob, on);
  if (age === null) throw new Error(`no age for ${dob}`);
  return age;
};

describe('bug 9: one pace label from every entry point', () => {
  const goal = saveGoal('STANDARD');
  const context = { sex: client.sex, unit: 'kg' } as const;

  it('reproduces the cause: the saved kcal re-judged against today is "custom"', () => {
    expect(ageYearsFromDob(client.dob, savedOn)).toBe(31);
    expect(ageYearsFromDob(client.dob, today)).toBe(32);
    // The goal form seeds `goal.targetKcal`; a year older, the recommendation moved by more than 1 kcal.
    expect(formView(goal, goal.targetKcal).warning).toBe('custom');
  });

  it('gives "Standard" on the Plan tab, the goal form, intake and Tools', () => {
    const planTab = savedGoalPace(goal, context).label;
    const goalForm = formView(goal, goalFormTargetKcal(goal, context)).label;
    // Intake and Tools build the same view from the client's inputs with no saved kcal.
    const intakeAndTools = formView(goal, null).label;
    expect([planTab, goalForm, intakeAndTools]).toEqual(['Standard', 'Standard', 'Standard']);
  });

  it('keeps a coach-set kcal "Custom" everywhere', () => {
    const custom = saveGoal('STANDARD', { targetKcal: (goal.targetKcal ?? 0) - 150 });
    expect(isCustomGoalKcal(custom, context)).toBe(true);
    expect(savedGoalPace(custom, context).label).toBe('Custom');
    expect(formView(custom, goalFormTargetKcal(custom, context)).label).toBe('Custom');
  });

  it("judges a goal against the tenant's kg/week for its pace", () => {
    const tenantWeekly = -0.75;
    const tenantGoal = saveGoal('STANDARD', { weeklyDeltaKg: tenantWeekly });
    const tenantContext = { ...context, weeklyDeltaKg: tenantWeekly };
    expect(isCustomGoalKcal(tenantGoal, tenantContext)).toBe(false);
    expect(savedGoalPace(tenantGoal, tenantContext).label).toBe('Standard');
    expect(goalFormTargetKcal(tenantGoal, tenantContext)).toBeNull();
    // Without the tenant's figure the same calories are not the default Standard pace.
    expect(isCustomGoalKcal(tenantGoal, context)).toBe(true);
  });

  it('reads a goal saved before calorie override as its named pace', () => {
    expect(isCustomGoalKcal({ ...goal, targetKcal: null }, context)).toBe(false);
    expect(isCustomGoalKcal({ ...goal, tdeeEstimate: null }, context)).toBe(false);
  });

  it('shows the planned weekly change in the coach unit', () => {
    expect(savedGoalPace({ ...goal, expectedWeeklyDeltaKg: -0.51 }, context).text).toBe(
      `Standard · ${MINUS}0.51${NBSP}kg/wk`,
    );
  });
});

describe('pace words', () => {
  it('maps every rate and throws on an unknown one', () => {
    expect(['CONSERVATIVE', 'STANDARD', 'AGGRESSIVE'].map(paceWord)).toEqual([
      'Gentle',
      'Standard',
      'Aggressive',
    ]);
    expect(paceLabel('AGGRESSIVE', true)).toBe('Custom');
    expect(() => paceWord('TURBO')).toThrow(/Unknown goal rate/);
  });

  it.each(['constructor', '__proto__'])(
    'rejects the inherited rate %s unless pace is custom',
    (rate) => {
      const error = new Error(`Unknown goal rate: ${rate}`);
      expect(() => paceWord(rate)).toThrow(error);
      expect(() => paceLabel(rate, false)).toThrow(error);
      expect(paceLabel(rate, true)).toBe('Custom');
    },
  );

  it('formats the weekly change in kg or lb, never "−0"', () => {
    expect(formatWeeklyChange(-0.51, 'kg')).toBe(`${MINUS}0.51${NBSP}kg/wk`);
    expect(formatWeeklyChange(0.25, 'lb')).toBe(`+0.55${NBSP}lb/wk`);
    expect(formatWeeklyChange(-0.001, 'kg')).toBe(`0${NBSP}kg/wk`);
    expect(() => formatWeeklyChange(Number.NaN, 'kg')).toThrow();
  });
});
