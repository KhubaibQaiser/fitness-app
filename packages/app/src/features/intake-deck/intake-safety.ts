import type { UnitPrefs } from '@gymos/core/units';
import { calendarDateOf, deviceDayOf } from '../../lib/format/dates';
import { lowTargetWarning } from '../../lib/low-target-weight';
import { parseConditions } from '../client-onboarding/validate-step';
import { intakeTargetFloors, intakeTargetKg } from './intake-numbers';
import type { IntakeCalc } from './intake-preview';
import type { IntakeValues } from './intake-values';

export type SafetyTone = 'flag' | 'over';
export type SafetyIcon = 'warn' | 'alert' | 'flag' | 'heart';
export type SafetyItem = {
  key: string;
  tone: SafetyTone;
  icon: SafetyIcon;
  title: string;
  sentence: string;
};

const kcal = new Intl.NumberFormat('en-PK', { maximumFractionDigits: 0 });
const NO_PLAN =
  'The planner will not generate a meal plan for this client. Use clinical judgment. GymOS is not medical advice.';

export const isUnder16 = (dob: string, today: Date): boolean => {
  const born = calendarDateOf(dob.trim());
  if (born === null) return false;
  const day = deviceDayOf(today).getTime();
  const sixteen = Date.UTC(born.getUTCFullYear() + 16, born.getUTCMonth(), born.getUTCDate());
  return born.getTime() <= day && day < sixteen;
};

export const UNDER_16: SafetyItem = {
  key: 'u16',
  tone: 'flag',
  icon: 'flag',
  title: 'Under 16',
  sentence: NO_PLAN,
};

export const buildSafety = (
  v: IntakeValues,
  calc: IntakeCalc | null,
  today: Date,
  prefs: UnitPrefs,
): SafetyItem[] => {
  const items: SafetyItem[] = [];
  const p = calc?.preview;
  const issue = p?.safetyIssue ?? null;
  if (issue !== null) {
    items.push({
      key: 'refused',
      tone: 'flag',
      icon: 'warn',
      title: issue.title,
      sentence: issue.detail,
    });
  } else if (p !== undefined && calc?.pace != null) {
    if (p.belowSexFloor) {
      items.push({
        key: 'floor',
        tone: 'flag',
        icon: 'warn',
        title: `Below the ${kcal.format(calc.pace.sexFloorKcal)} kcal minimum for this client`,
        sentence: 'This may not be healthy. Review at check-in.',
      });
    }
    if (p.beyondRecommended) {
      items.push({
        key: 'beyond',
        tone: 'over',
        icon: 'alert',
        title: 'Beyond the recommended Aggressive pace',
        sentence: 'This may not be healthy for every client. Review at check-in.',
      });
    }
    if (p.paceAdjustment !== null) {
      items.push({
        key: 'limited',
        tone: 'over',
        icon: 'alert',
        title: p.paceAdjustment.title,
        sentence: p.paceAdjustment.detail,
      });
    }
  }
  const floors = intakeTargetFloors(v, prefs, today);
  items.push(...lowTargetWarning(intakeTargetKg(v, prefs), floors, prefs.weight));
  if (isUnder16(v.dob, today)) items.push(UNDER_16);
  if (v.sex === 'F' && v.pregnant) {
    items.push({
      key: 'pregnant',
      tone: 'flag',
      icon: 'flag',
      title: 'Pregnancy noted',
      sentence: NO_PLAN,
    });
  }
  const conditions = parseConditions(v.conditions);
  if (v.clearance || conditions.length > 0) {
    items.push({
      key: 'medical',
      tone: 'over',
      icon: 'heart',
      title: v.clearance ? 'Physician clearance required' : 'Medical conditions noted',
      sentence: `${conditions.length > 0 ? `${conditions.join(', ')}. ` : ''}Use clinical judgment. GymOS is not medical advice.`,
    });
  }
  return items;
};
