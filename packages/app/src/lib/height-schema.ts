import { z } from 'zod';
import type { HeightUnit } from '@gymos/core/units';
import { ftInToCm } from './height-units';

const CM = { min: 100, max: 305 };
const FEET = { min: 1, max: 8 };
const INCHES = { min: 0, max: 11.9 };

export const HEIGHT_ENDS = {
  cm: { from: `${CM.min}`, to: `${CM.max} cm` },
  ft_in: { from: '3 ft 4 in', to: `${FEET.max} ft ${INCHES.max} in` },
} as const satisfies Record<HeightUnit, { from: string; to: string }>;

export const INCHES_RANGE = `from ${INCHES.min} to ${INCHES.max}`;
export const INCHES_SENTENCE = `Inches go ${INCHES_RANGE}.`;

const typedNumber = z.string().trim().min(1).transform(Number);
const typedNumberOrZero = z.string().trim().transform(Number);

const cmSchema = z.object({ cm: typedNumber.pipe(z.number().min(CM.min).max(CM.max)) });

const ftInSchema = z
  .object({
    feet: typedNumber.pipe(z.number().int().min(FEET.min).max(FEET.max)),
    inches: typedNumberOrZero.pipe(z.number().min(INCHES.min).max(INCHES.max)),
  })
  .transform(({ feet, inches }) => ({ cm: ftInToCm(feet, inches) }))
  .refine(({ cm }) => cm >= CM.min, { path: ['feet'] });

export type HeightPart = 'cm' | 'feet' | 'inches';

const PARTS: Record<HeightUnit, readonly HeightPart[]> = {
  cm: ['cm'],
  ft_in: ['feet', 'inches'],
};

export const readHeight = (
  unit: HeightUnit,
  typed: Record<HeightPart, string>,
): { cm: number | null; bad: HeightPart[] } => {
  const read = (unit === 'cm' ? cmSchema : ftInSchema).safeParse(typed);
  if (read.success) return { cm: read.data.cm, bad: [] };
  const wrong = new Set(read.error.issues.map((issue) => issue.path[0]));
  return { cm: null, bad: PARTS[unit].filter((part) => wrong.has(part)) };
};
