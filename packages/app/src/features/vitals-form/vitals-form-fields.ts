import type { Vitals } from '@gymos/contracts';
import {
  parseReading,
  readingInRange,
  readingProblem,
  vitalToMetric,
  vitalToShown,
  weightLine,
  weightProblem,
  type VitalSpec,
  type VitalUnits,
  type WeightLine,
} from '../../lib/vital-reading';

export type VitalsSection = 'measure' | 'heart';

const reading = (
  key: keyof Vitals,
  min: number,
  max: number,
  section: VitalsSection | null,
  label: string,
  over: Partial<VitalSpec> = {},
) => ({
  key,
  min,
  max,
  section,
  label,
  kind: 'length' as VitalSpec['kind'],
  unit: 'cm',
  whole: false,
  ...over,
});
const count = (unit: string) => ({ kind: 'none', unit, whole: true }) as const;

export const VITALS_FIELDS = {
  weight: reading('weightKg', 20, 400, null, 'Weight', { kind: 'weight', unit: 'kg' }),
  waist: reading('waistCm', 30, 220, null, 'Waist'),
  chest: reading('chestCm', 30, 220, 'measure', 'Chest'),
  hip: reading('hipCm', 30, 220, 'measure', 'Hip'),
  armL: reading('armLeftCm', 10, 90, 'measure', 'Left arm'),
  armR: reading('armRightCm', 10, 90, 'measure', 'Right arm'),
  thighL: reading('thighLeftCm', 20, 120, 'measure', 'Left thigh'),
  thighR: reading('thighRightCm', 20, 120, 'measure', 'Right thigh'),
  rhr: reading('restingHr', 25, 220, 'heart', 'Resting heart rate', count('bpm')),
  sys: reading('bpSystolic', 60, 260, 'heart', 'Systolic', count('mmHg')),
  dia: reading('bpDiastolic', 30, 180, 'heart', 'Diastolic', count('mmHg')),
};

export type VitalsFieldId = keyof typeof VITALS_FIELDS;
export type VitalsValues = Record<VitalsFieldId, string>;
export type LastReading = { value: number; day: string };

const isVitalsFieldId = (key: string): key is VitalsFieldId => Object.hasOwn(VITALS_FIELDS, key);

export const VITALS_ORDER = Object.keys(VITALS_FIELDS).filter(isVitalsFieldId);

export const EMPTY_VITALS: VitalsValues = {
  weight: '',
  waist: '',
  chest: '',
  hip: '',
  armL: '',
  armR: '',
  thighL: '',
  thighR: '',
  rhr: '',
  sys: '',
  dia: '',
};

export const lastReadings = (
  newestFirst: readonly Vitals[],
): Partial<Record<VitalsFieldId, LastReading>> => {
  const last: Partial<Record<VitalsFieldId, LastReading>> = {};
  for (const id of VITALS_ORDER)
    for (const row of newestFirst) {
      const value = row[VITALS_FIELDS[id].key];
      if (typeof value !== 'number') continue;
      last[id] = { value, day: row.recordedOn ?? row.recordedAt.slice(0, 10) };
      break;
    }
  return last;
};

export const lastPlaceholder = (
  id: VitalsFieldId,
  last: LastReading | undefined,
  units: VitalUnits,
): string | undefined =>
  last === undefined
    ? undefined
    : `Last ${Math.round(vitalToShown(last.value, VITALS_FIELDS[id], units) * 10) / 10}`;

export const typedCount = (v: VitalsValues): number =>
  VITALS_ORDER.filter((id) => v[id].trim() !== '').length;

export type VitalsProblems = {
  errors: Partial<Record<VitalsFieldId, string>>;
  first: VitalsFieldId | null;
  sections: VitalsSection[];
  alert: string;
};

export const vitalsProblems = (v: VitalsValues, units: VitalUnits): VitalsProblems => {
  const errors: VitalsProblems['errors'] = {};
  for (const id of VITALS_ORDER) {
    if (v[id].trim() === '') continue;
    const check = id === 'weight' ? weightProblem : readingProblem;
    const problem = check(v[id], VITALS_FIELDS[id], units);
    if (problem !== undefined) errors[id] = problem;
  }
  const noSys = v.sys.trim() === '';
  if (noSys !== (v.dia.trim() === ''))
    errors[noSys ? 'sys' : 'dia'] = 'Enter both blood pressure numbers';
  const bad = VITALS_ORDER.filter((id) => errors[id] !== undefined);
  const sentences = bad.map((id) => `${errors[id] ?? ''}.`).join(' ');
  return {
    errors,
    first: bad[0] ?? null,
    sections: (['measure', 'heart'] as const).filter((s) =>
      bad.some((id) => VITALS_FIELDS[id].section === s),
    ),
    alert: bad.length > 1 ? `${bad.length} problems. ${sentences}` : sentences,
  };
};

export type VitalsWhen = { recordedAt?: string; recordedOn?: string };

export const vitalsPayload = (
  v: VitalsValues,
  units: VitalUnits,
  when: VitalsWhen,
): Record<string, number | string> => {
  const body: Record<string, number | string> = { ...when };
  for (const id of VITALS_ORDER)
    if (v[id].trim() !== '')
      body[VITALS_FIELDS[id].key] = vitalToMetric(parseReading(v[id]), VITALS_FIELDS[id], units);
  return body;
};

export const typedWaistCm = (v: VitalsValues, units: VitalUnits): number | null =>
  readingInRange(v.waist, VITALS_FIELDS.waist, units);

export const vitalsWeightLine = (
  text: string,
  last: LastReading | undefined,
  older: boolean,
  units: VitalUnits,
): { kind: WeightLine['kind'] | 'first'; figure: string } => {
  const kg = readingInRange(text, VITALS_FIELDS.weight, units);
  if (last === undefined) return { kind: kg === null ? 'none' : 'first', figure: '' };
  return weightLine(older ? null : kg, { kg: last.value, date: last.day }, units);
};

const typedWords = (v: VitalsValues): string => {
  const n = typedCount(v);
  return n === 0 ? 'The date' : `${n} ${n === 1 ? 'measurement' : 'measurements'}`;
};

export const vitalsLeaveLine = (v: VitalsValues, firstName: string): string =>
  `${typedWords(v)} for ${firstName} will not be saved.`;

export const vitalsSentLine = (v: VitalsValues, firstName: string): string =>
  `${typedCount(v) === 0 ? 'The measurements' : typedWords(v)} for ${firstName} may still be saved.`;
