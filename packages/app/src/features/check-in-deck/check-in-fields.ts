import type { CheckIn, LengthUnit, WeightUnit } from '@gymos/contracts';
import { cmToIn, inToCm, kgToLb, lbToKg } from '@gymos/core/units';
import { formatBodyWeight, formatWeightChange } from '../../lib/format/units';

/**
 * The check-in form's fields (docs/revamp/design/check-in/design.md 5.6 to 5.9): what is typed, the sentences
 * for each problem, the weight's helper line and the body the API takes. The ranges are the API's
 * (`apps/api/src/schemas.ts` `recordVitalsBody`); records stay metric, the coach types in his own unit.
 */

/** The owner's pick (open point 1, 2026-12-10): warn past a change of 5% of the last weight; never block. */
export const UNUSUAL_WEIGHT_SHARE = 0.05;

export type CheckInFieldId =
  'weight' | 'rhr' | 'sys' | 'dia' | 'fat' | 'muscle' | 'waist' | 'hip' | 'chest';
export type CheckInSection = 'heart' | 'body';
export type CheckInUnits = { weight: WeightUnit; length: LengthUnit };

export type CheckInValues = Record<CheckInFieldId, string> & {
  adherence: 1 | 2 | 3 | 4 | 5 | null;
  notes: string;
};

export const EMPTY_CHECK_IN_VALUES: CheckInValues = {
  weight: '',
  rhr: '',
  sys: '',
  dia: '',
  fat: '',
  muscle: '',
  waist: '',
  hip: '',
  chest: '',
  adherence: null,
  notes: '',
};

type Kind = 'weight' | 'length' | 'none';
type Spec = {
  min: number;
  max: number;
  kind: Kind;
  unit: string;
  whole: boolean;
  section: CheckInSection | null;
  key: string;
};

export const CHECK_IN_FIELDS: Record<CheckInFieldId, Spec> = {
  weight: {
    min: 20,
    max: 400,
    kind: 'weight',
    unit: 'kg',
    whole: false,
    section: null,
    key: 'weightKg',
  },
  rhr: {
    min: 25,
    max: 220,
    kind: 'none',
    unit: 'bpm',
    whole: true,
    section: 'heart',
    key: 'restingHr',
  },
  sys: {
    min: 60,
    max: 260,
    kind: 'none',
    unit: 'mmHg',
    whole: true,
    section: 'heart',
    key: 'bpSystolic',
  },
  dia: {
    min: 30,
    max: 180,
    kind: 'none',
    unit: 'mmHg',
    whole: true,
    section: 'heart',
    key: 'bpDiastolic',
  },
  fat: {
    min: 2,
    max: 70,
    kind: 'none',
    unit: '%',
    whole: false,
    section: 'body',
    key: 'bodyFatPct',
  },
  muscle: {
    min: 5,
    max: 120,
    kind: 'weight',
    unit: 'kg',
    whole: false,
    section: 'body',
    key: 'muscleMassKg',
  },
  waist: {
    min: 30,
    max: 220,
    kind: 'length',
    unit: 'cm',
    whole: false,
    section: 'body',
    key: 'waistCm',
  },
  hip: {
    min: 30,
    max: 220,
    kind: 'length',
    unit: 'cm',
    whole: false,
    section: 'body',
    key: 'hipCm',
  },
  chest: {
    min: 30,
    max: 220,
    kind: 'length',
    unit: 'cm',
    whole: false,
    section: 'body',
    key: 'chestCm',
  },
};

/** Fields in the order the form shows them, so the first problem is the first on screen. */
const ORDER: readonly CheckInFieldId[] = [
  'weight',
  'rhr',
  'sys',
  'dia',
  'fat',
  'muscle',
  'waist',
  'hip',
  'chest',
];

const toShown = (metric: number, kind: Kind, units: CheckInUnits) => {
  if (kind === 'weight' && units.weight === 'lb') return kgToLb(metric);
  if (kind === 'length' && units.length === 'in') return cmToIn(metric);
  return metric;
};
const toMetric = (shown: number, kind: Kind, units: CheckInUnits) => {
  if (kind === 'weight' && units.weight === 'lb') return lbToKg(shown);
  if (kind === 'length' && units.length === 'in') return inToCm(shown);
  return shown;
};

/** The unit a field is typed in. */
export const checkInFieldUnit = (id: CheckInFieldId, units: CheckInUnits): string => {
  const { kind, unit } = CHECK_IN_FIELDS[id];
  if (kind === 'weight') return units.weight;
  if (kind === 'length') return units.length;
  return unit;
};

/** The API's range in the coach's unit; a converted range is rounded inward so every value in it is accepted. */
const range = (id: CheckInFieldId, units: CheckInUnits) => {
  const { min, max, kind } = CHECK_IN_FIELDS[id];
  const lo = toShown(min, kind, units);
  const hi = toShown(max, kind, units);
  return lo === min ? { lo: min, hi: max } : { lo: Math.ceil(lo), hi: Math.floor(hi) };
};

/** A plain decimal (digits, then an optional `.` or `,` fraction); NaN otherwise, so "5e1" or "0x32" is refused. */
const parse = (text: string) => {
  const t = text.trim();
  return /^\d+(?:[.,]\d*)?$/.test(t) ? Number(t.replace(',', '.')) : NaN;
};

const fieldProblem = (
  id: CheckInFieldId,
  text: string,
  units: CheckInUnits,
): string | undefined => {
  const n = parse(text);
  const { lo, hi } = range(id, units);
  const unit = checkInFieldUnit(id, units);
  if (id === 'weight') {
    if (text.trim() === '') return "Enter today's weight";
    if (!(n > 0)) return 'Enter a valid weight';
    return n < lo || n > hi ? `Enter a weight between ${lo} and ${hi} ${unit}` : undefined;
  }
  if (text.trim() === '') return undefined;
  if (!Number.isFinite(n)) return 'Enter a number';
  if (CHECK_IN_FIELDS[id].whole && !Number.isInteger(n)) return 'Enter a whole number';
  if (n < lo || n > hi) return `Enter ${lo} to ${hi}${unit === '%' ? '' : ' '}${unit}`;
  return undefined;
};

export type CheckInProblems = {
  errors: Partial<Record<CheckInFieldId, string>>;
  adherence: string | undefined;
  /** The first failing control on screen, which takes focus. */
  first: CheckInFieldId | 'adherence' | null;
  /** The section of "More, if you measured" holding the first failing optional field. */
  open: CheckInSection | null;
  /** What the alert region reads ("2 problems. …"), empty when there is none (shared 9.11). */
  alert: string;
};

export const checkInProblems = (v: CheckInValues, units: CheckInUnits): CheckInProblems => {
  const errors: Partial<Record<CheckInFieldId, string>> = {};
  for (const id of ORDER) {
    const problem = fieldProblem(id, v[id], units);
    if (problem !== undefined) errors[id] = problem;
  }
  // One blood pressure number without the other: the empty one says so.
  const sysEmpty = v.sys.trim() === '';
  const diaEmpty = v.dia.trim() === '';
  if (sysEmpty !== diaEmpty) errors[sysEmpty ? 'sys' : 'dia'] = 'Enter both blood pressure numbers';
  const adherence = v.adherence === null ? "Choose the week's adherence" : undefined;
  const bad = ORDER.filter((id) => errors[id] !== undefined);
  const sentences = [
    ...(errors.weight === undefined ? [] : [errors.weight]),
    ...(adherence === undefined ? [] : [adherence]),
    ...bad.flatMap((id) => (id === 'weight' ? [] : [errors[id] ?? ''])),
  ];
  const optional = bad.find((id) => id !== 'weight');
  return {
    errors,
    adherence,
    first:
      errors.weight !== undefined
        ? 'weight'
        : adherence !== undefined
          ? 'adherence'
          : (optional ?? null),
    open: optional === undefined ? null : CHECK_IN_FIELDS[optional].section,
    alert:
      sentences.length === 0
        ? ''
        : `${sentences.length > 1 ? `${sentences.length} problems. ` : ''}${sentences.map((s) => `${s}.`).join(' ')}`,
  };
};

export type CheckInWeightLine = {
  /** `last`: nothing typed; `change` / `same`: the change since; `odd`: past the unusual share; `none`: nothing before. */
  kind: 'last' | 'change' | 'same' | 'odd' | 'none';
  figure: string;
};

/**
 * The weight's helper line (5.6). The change is the one figure the device works out: the difference of two
 * weights, in the coach's unit, to one decimal.
 */
export const checkInWeightLine = (
  text: string,
  last: { kg: number; date: string } | null,
  units: CheckInUnits,
): CheckInWeightLine => {
  if (last === null) return { kind: 'none', figure: '' };
  const n = parse(text);
  if (text.trim() === '' || !(n > 0))
    return { kind: 'last', figure: formatBodyWeight(last.kg, units.weight) };
  const kg = toMetric(n, 'weight', units);
  const figure = formatWeightChange(kg - last.kg, units.weight);
  if (Math.abs(kg - last.kg) > last.kg * UNUSUAL_WEIGHT_SHARE) return { kind: 'odd', figure };
  return figure.startsWith('0') ? { kind: 'same', figure: '' } : { kind: 'change', figure };
};

export const checkInWaistCm = (text: string, units: CheckInUnits): number | null => {
  const n = parse(text);
  const { lo, hi } = range('waist', units);
  return n >= lo && n <= hi ? toMetric(n, 'length', units) : null;
};

export type CheckInBody = {
  vitals: Record<string, number>;
  adherenceRating: 1 | 2 | 3 | 4 | 5;
  coachNotes?: string;
};

/** The body for `POST /v1/clients/{id}/check-ins`, in metric. */
export const checkInPayload = (v: CheckInValues, units: CheckInUnits): CheckInBody => {
  const p = checkInProblems(v, units);
  if (p.alert !== '' || v.adherence === null)
    throw new Error(`checkInPayload: the form has problems (${p.first ?? 'adherence'})`);
  const vitals: Record<string, number> = {};
  for (const id of ORDER) {
    if (v[id].trim() === '') continue;
    const spec = CHECK_IN_FIELDS[id];
    vitals[spec.key] = toMetric(parse(v[id]), spec.kind, units);
  }
  const notes = v.notes.trim();
  return { vitals, adherenceRating: v.adherence, ...(notes === '' ? {} : { coachNotes: notes }) };
};

const storedStep = (id: CheckInFieldId) => (CHECK_IN_FIELDS[id].kind === 'weight' ? 0.01 : 0.1);

export const holdsCheckIn = (row: CheckIn, sent: CheckInBody): boolean => {
  const stored: Record<CheckInFieldId, number | null | undefined> = {
    weight: row.weightKg,
    rhr: row.restingHr,
    sys: row.bpSystolic,
    dia: row.bpDiastolic,
    fat: row.bodyFatPct,
    muscle: row.muscleMassKg,
    waist: row.waistCm,
    hip: row.hipCm,
    chest: row.chestCm,
  };
  const sameReading = (id: CheckInFieldId) => {
    const was = stored[id];
    const now = sent.vitals[CHECK_IN_FIELDS[id].key];
    if (was == null || now === undefined) return was == null && now === undefined;
    return Math.abs(was - now) <= storedStep(id) / 2 + 1e-6;
  };
  return (
    row.adherenceRating === sent.adherenceRating &&
    (row.coachNotes ?? '') === (sent.coachNotes ?? '') &&
    ORDER.every(sameReading)
  );
};

export type CheckInEditBody = {
  vitals: Record<string, number | null>;
  adherenceRating: 1 | 2 | 3 | 4 | 5;
  coachNotes?: string | null;
};

/**
 * The body for `PATCH /v1/check-ins/{id}` (fix round 1): a field left as the form opened (`initial`) is not
 * sent, so the server keeps its stored value; a field emptied on purpose is sent as `null` to clear it. The
 * weight is always sent.
 */
export const checkInEditPayload = (
  v: CheckInValues,
  units: CheckInUnits,
  initial: CheckInValues,
): CheckInEditBody => {
  const full = checkInPayload(v, units);
  const vitals: Record<string, number | null> = {};
  for (const id of ORDER) {
    const text = v[id].trim();
    if (id !== 'weight' && text === initial[id].trim()) continue;
    const key = CHECK_IN_FIELDS[id].key;
    vitals[key] = full.vitals[key] ?? null;
  }
  const body = { vitals, adherenceRating: full.adherenceRating };
  const notes = v.notes.trim();
  if (notes === initial.notes.trim()) return body;
  return { ...body, coachNotes: notes === '' ? null : notes };
};

/** A saved metric reading as the coach types it (Edit inputs fills the form with these). */
export const checkInShownValue = (
  metric: number | null | undefined,
  id: CheckInFieldId,
  units: CheckInUnits,
) =>
  metric == null
    ? ''
    : String(Math.round(toShown(metric, CHECK_IN_FIELDS[id].kind, units) * 10) / 10);

const asRating = (n: number | null) =>
  n === 1 || n === 2 || n === 3 || n === 4 || n === 5 ? n : null;

/** Edit inputs: the form filled from the stored check-in alone, so a reload loses no reading (fix round 1). */
export const checkInEditValues = (row: CheckIn, units: CheckInUnits): CheckInValues => ({
  weight: checkInShownValue(row.weightKg, 'weight', units),
  rhr: checkInShownValue(row.restingHr, 'rhr', units),
  sys: checkInShownValue(row.bpSystolic, 'sys', units),
  dia: checkInShownValue(row.bpDiastolic, 'dia', units),
  fat: checkInShownValue(row.bodyFatPct, 'fat', units),
  muscle: checkInShownValue(row.muscleMassKg, 'muscle', units),
  waist: checkInShownValue(row.waistCm, 'waist', units),
  hip: checkInShownValue(row.hipCm, 'hip', units),
  chest: checkInShownValue(row.chestCm, 'chest', units),
  adherence: asRating(row.adherenceRating),
  notes: row.coachNotes ?? '',
});
