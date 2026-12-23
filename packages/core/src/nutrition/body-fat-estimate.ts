import type { Sex } from './types';

export const BODY_FAT_ESTIMATE_MIN_AGE = 20;

export type BodyFatEstimateInput = {
  readonly sex: Sex | null;
  readonly ageYears: number | null;
  readonly pregnant: boolean;
  readonly heightCm: number | null;
  readonly waistCm: number | null;
};

export const bodyFatEstimatePct = ({
  sex,
  ageYears,
  pregnant,
  heightCm,
  waistCm,
}: BodyFatEstimateInput): number | null => {
  if (sex === null || pregnant || heightCm === null || waistCm === null) return null;
  if (ageYears === null || ageYears < BODY_FAT_ESTIMATE_MIN_AGE) return null;
  if (!(heightCm > 0) || !(waistCm > 0)) return null;
  const relativeFatMass = 64 - (20 * heightCm) / waistCm + (sex === 'F' ? 12 : 0);
  const pct = Math.round(relativeFatMass);
  return Number.isFinite(pct) && pct > 0 ? pct : null;
};
