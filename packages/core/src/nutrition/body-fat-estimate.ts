import type { Sex } from './types';

export const BODY_FAT_ESTIMATE_MIN_AGE = 20;

export type BodyFatEstimateClient = {
  readonly sex: Sex | null;
  readonly ageYears: number | null;
  readonly pregnant: boolean;
  readonly heightCm: number | null;
};

export type BodyFatEstimateInput = BodyFatEstimateClient & { readonly waistCm: number | null };

export const canEstimateBodyFat = ({
  sex,
  ageYears,
  pregnant,
  heightCm,
}: BodyFatEstimateClient): boolean =>
  sex !== null &&
  !pregnant &&
  ageYears !== null &&
  ageYears >= BODY_FAT_ESTIMATE_MIN_AGE &&
  heightCm !== null &&
  heightCm > 0;

export const bodyFatEstimatePct = (input: BodyFatEstimateInput): number | null => {
  const { sex, heightCm, waistCm } = input;
  if (!canEstimateBodyFat(input) || heightCm === null || waistCm === null || !(waistCm > 0))
    return null;
  const relativeFatMass = 64 - (20 * heightCm) / waistCm + (sex === 'F' ? 12 : 0);
  const pct = Math.round(relativeFatMass);
  return Number.isFinite(pct) && pct > 0 ? pct : null;
};
