import { calendarDateOf } from '../../lib/format/dates';
import { parseConditions } from '../client-onboarding/validate-step';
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

/**
 * Whether the date of birth makes the client under 16 (design 5.10, O447): a real calendar day, not after today,
 * less than 16 years back. It does not need an age the working can use: a client of a few months is under 16 too.
 */
export const isUnder16 = (dob: string, today: Date): boolean => {
  const born = calendarDateOf(dob.trim());
  if (born === null) return false;
  const day = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  const sixteen = Date.UTC(born.getUTCFullYear() + 16, born.getUTCMonth(), born.getUTCDate());
  return born.getTime() <= day && day < sixteen;
};

/** The under-16 banner (5.10), which step 1 also shows as soon as the date is given (O447). */
export const UNDER_16: SafetyItem = {
  key: 'u16',
  tone: 'flag',
  icon: 'flag',
  title: 'Under 16',
  sentence: NO_PLAN,
};

/**
 * The safety states in order (design 5.10): a refusal of the calculation, which hides the next three; below the
 * floor; beyond the recommended pace; a pace limited by the shipped clamps; under 16; pregnancy; the medical gate.
 * The words of the first four are the shipped preview's and pace control's.
 */
export const buildSafety = (
  v: IntakeValues,
  calc: IntakeCalc | null,
  today: Date,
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
