import type { PublicConfig } from '@gymos/contracts';
import { GOAL_DELTA, PROTEIN_G_PER_KG, type GoalPreset } from '@gymos/core/nutrition';
import { GOAL_PRESET_OPTIONS, GOAL_RATE_OPTIONS } from '../../../lib/goal-options';
import { formatPaceKgPerWeek, formatPacePct } from '../../../lib/goal-pace';

const BLURB: Record<GoalPreset, string> = {
  LOSE: 'Deficit with the highest protein to protect muscle.',
  RECOMP: 'Mild deficit. Lose fat while keeping or building muscle.',
  MAINTAIN: 'Eat at TDEE to hold weight steady.',
  GAIN: 'Surplus to support muscle gain.',
};

const DEFAULT_SENTENCE =
  'A named pace sets the target as TDEE × (1 + adjustment), then keeps it inside the safety limits. A minus is a deficit, a plus a surplus.';
const KG_FORMULA =
  'Named pace in kg: TDEE + weekly kg × 7,700 ÷ 7, rounded, then kept inside the limits';
const FORMULA = [
  'Named pace: TDEE × (1 + adjustment), rounded, then kept inside the limits',
  'Your own calories: a warning below the floor for the client’s sex or past Aggressive; never under 800',
  'The weekly change shown is worked out from the stored target',
];

const names = new Intl.ListFormat('en-GB');

export const targetsPaces = (
  table: NonNullable<PublicConfig['nutrition']>['weeklyDeltaKg'] | undefined,
) => {
  const cards = GOAL_PRESET_OPTIONS.map(({ value: goal, label: name }) => {
    const paces = GOAL_RATE_OPTIONS.map(({ value: rate, label }) => {
      const kg = table?.[goal]?.[rate];
      return {
        label,
        inKg: kg !== undefined,
        value: kg === undefined ? formatPacePct(GOAL_DELTA[goal][rate]) : formatPaceKgPerWeek(kg),
      };
    });
    return {
      name,
      blurb: BLURB[goal],
      protein: `${PROTEIN_G_PER_KG[goal]} g/kg protein`,
      inKg: paces.some((p) => p.inKg),
      paces,
    };
  });
  const own = cards.filter((c) => c.inKg).map((c) => c.name);
  return {
    cards,
    sentence:
      own.length === 0
        ? DEFAULT_SENTENCE
        : `This workspace sets ${names.format(own)} as a weekly change in kg. A named pace is still kept inside the safety limits, and the weekly change shown is worked out from that safe target.`,
    formula: own.length === 0 ? FORMULA : [KG_FORMULA, ...FORMULA],
  };
};

export type TargetsPaces = ReturnType<typeof targetsPaces>;
