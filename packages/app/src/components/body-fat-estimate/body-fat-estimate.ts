import type { ClientDetail, Vitals } from '@gymos/contracts';
import {
  bodyFatEstimatePct,
  canEstimateBodyFat,
  type BodyFatEstimateClient,
} from '@gymos/core/nutrition';
import { ageOn } from '../../lib/age-on';
import { formatShortDate } from '../../lib/format/dates';

type Client = Pick<ClientDetail['client'], 'sex' | 'dob' | 'heightCm' | 'medicalFlags'>;

export type LatestWaist = { cm: number; day: string };

export type BodyFatEstimateWords = { source: string; value: string; missing: boolean };

export const latestWaistOf = (newestFirst: readonly Vitals[]): LatestWaist | null => {
  for (const v of newestFirst)
    if (v.waistCm !== null) return { cm: v.waistCm, day: v.recordedOn ?? v.recordedAt };
  return null;
};

const estimateClient = (c: Client, today: string): BodyFatEstimateClient => ({
  sex: c.sex,
  ageYears: c.dob === null ? null : ageOn(c.dob, today),
  pregnant: c.medicalFlags?.pregnant === true,
  heightCm: c.heightCm,
});

export const clientBodyFatPct = (c: Client, waistCm: number, today: string): number | null =>
  bodyFatEstimatePct({ ...estimateClient(c, today), waistCm });

export const bodyFatEstimateWords = (
  c: Client,
  typedCm: number | null,
  latest: LatestWaist | null,
  today: string,
): BodyFatEstimateWords | null => {
  if (!canEstimateBodyFat(estimateClient(c, today))) return null;
  const waist =
    typedCm !== null
      ? { cm: typedCm, source: 'From height and this waist' }
      : latest !== null
        ? { cm: latest.cm, source: `From the waist of ${formatShortDate(latest.day, today)}` }
        : null;
  if (waist === null)
    return { source: 'From height and waist', value: 'Add a waist to see it', missing: true };
  const pct = clientBodyFatPct(c, waist.cm, today);
  return pct === null ? null : { source: waist.source, value: `about ${pct}%`, missing: false };
};
