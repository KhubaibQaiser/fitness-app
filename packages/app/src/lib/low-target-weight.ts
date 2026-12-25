import type { TargetWeightFloors } from '@gymos/core/nutrition';
import { formatWeight, parseWeight, type WeightUnit } from '@gymos/core/units';
import { formatBodyWeight } from './format/units';

const TENTH = 0.1;

const roundedUp = (kg: number, unit: WeightUnit): string => {
  const { value } = formatWeight(kg, unit);
  const isEnough = parseWeight(value, unit) >= kg;
  return formatBodyWeight(parseWeight(isEnough ? value : value + TENTH, unit), unit);
};

export const lowTargetProblem = (
  targetKg: number,
  floors: TargetWeightFloors | null,
  unit: WeightUnit,
): string | undefined =>
  floors !== null && targetKg < floors.refusedUnderKg
    ? `Enter ${roundedUp(floors.refusedUnderKg, unit)} or more. Less is dangerously low for this height.`
    : undefined;

export const lowTargetWarning = (
  targetKg: number | null,
  floors: TargetWeightFloors | null,
  unit: WeightUnit,
) =>
  targetKg === null ||
  floors === null ||
  targetKg < floors.refusedUnderKg ||
  targetKg >= floors.underweightUnderKg
    ? []
    : [
        {
          key: 'lowTarget',
          tone: 'flag' as const,
          icon: 'warn' as const,
          title: 'Target weight is in the underweight range',
          sentence: `Under ${roundedUp(floors.underweightUnderKg, unit)} counts as underweight at this height. Use clinical judgment.`,
        },
      ];
