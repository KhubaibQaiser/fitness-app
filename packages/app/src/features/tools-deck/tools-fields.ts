import { cmToIn, kgToLb, parseWeight, type UnitPrefs } from '@gymos/core/units';
import { ftInToCm } from '../../lib/height-units';

/** Every number field on the Tools screen (Tools 5.5, 5.8). */
export type ToolsFieldId = 'weight' | 'age' | 'heightCm' | 'heightFt' | 'heightIn' | 'kcal';
export type ToolsFieldValues = Record<ToolsFieldId, string>;

/** The order the wells show them in, which the error line follows. */
const ORDER: readonly ToolsFieldId[] = [
  'weight',
  'age',
  'heightCm',
  'heightFt',
  'heightIn',
  'kcal',
];

// The API's ranges for a client's weight and height (`apps/api/src/schemas.ts`); age has none there.
const WEIGHT_KG = { min: 20, max: 400 };
const HEIGHT_CM = { min: 100, max: 305 };
const AGE = { min: 10, max: 120 };

const num = (raw: string): number => (raw.trim() === '' ? Number.NaN : Number(raw));
const within = (n: number, r: { min: number; max: number }) => n >= r.min && n <= r.max;
const inRange = (n: number, r: { min: number; max: number }) =>
  Number.isFinite(n) && within(n, r) ? n : null;

/** Empty inches are 0 (5.5); anything else must be a number of 0 or more. */
const inches = (raw: string): number => (raw.trim() === '' ? 0 : Number(raw));
const inchesGood = (raw: string) => Number.isFinite(inches(raw)) && inches(raw) >= 0;

type BodyValues = Omit<ToolsFieldValues, 'kcal'>;

const heightCmOf = (values: BodyValues, units: UnitPrefs): number | null => {
  if (units.height === 'cm') return inRange(num(values.heightCm), HEIGHT_CM);
  const ft = num(values.heightFt);
  if (!Number.isFinite(ft) || ft <= 0 || !inchesGood(values.heightIn)) return null;
  return inRange(ftInToCm(ft, inches(values.heightIn)), HEIGHT_CM);
};

/** The body the calculators work from, in kg, cm and years; null for a value missing or out of range. */
export const toolsBody = (values: BodyValues, units: UnitPrefs) => {
  const w = num(values.weight);
  return {
    weightKg: Number.isFinite(w) ? inRange(parseWeight(w, units.weight), WEIGHT_KG) : null,
    heightCm: heightCmOf(values, units),
    ageYears: inRange(num(values.age), AGE),
  };
};

const good = (id: ToolsFieldId, values: ToolsFieldValues, units: UnitPrefs): boolean => {
  switch (id) {
    case 'weight':
      return toolsBody(values, units).weightKg !== null;
    case 'age':
      return toolsBody(values, units).ageYears !== null;
    case 'heightCm':
      return heightCmOf(values, { ...units, height: 'cm' }) !== null;
    case 'heightFt':
      // The inches carry their own mark; a bad inches value leaves the feet unmarked.
      return (
        !inchesGood(values.heightIn) || heightCmOf(values, { ...units, height: 'ft_in' }) !== null
      );
    case 'heightIn':
      return inchesGood(values.heightIn);
    case 'kcal': {
      const n = num(values.kcal);
      return Number.isFinite(n) && n > 0;
    }
    default: {
      const never: never = id;
      throw new Error(`Unknown Tools field: ${String(never)}`);
    }
  }
};

/** The fields among `ids` whose value is not good, in the wells' order. */
export const toolsBadFields = (
  values: ToolsFieldValues,
  units: UnitPrefs,
  ids: readonly ToolsFieldId[],
): ToolsFieldId[] => ORDER.filter((id) => ids.includes(id) && !good(id, values, units));

const lb = { min: Math.ceil(kgToLb(WEIGHT_KG.min)), max: Math.floor(kgToLb(WEIGHT_KG.max)) };
const ftIn = (totalIn: number) => {
  const ft = Math.floor(totalIn / 12);
  const rest = totalIn - ft * 12;
  return rest === 0 ? `${ft} ft` : `${ft} ft ${rest} in`;
};

/** What each field asks for, in the coach's units (the error line names the inside of each range). */
const asks = (id: ToolsFieldId, units: UnitPrefs): { word: string; range: string } => {
  if (id === 'weight')
    return {
      word: 'weight',
      range:
        units.weight === 'kg'
          ? `from ${WEIGHT_KG.min} to ${WEIGHT_KG.max} kg`
          : `from ${lb.min} to ${lb.max} lb`,
    };
  if (id === 'age') return { word: 'age', range: `from ${AGE.min} to ${AGE.max}` };
  if (id === 'kcal') return { word: 'daily calories', range: 'above 0' };
  return {
    word: 'height',
    range:
      units.height === 'cm'
        ? `from ${HEIGHT_CM.min} to ${HEIGHT_CM.max} cm`
        : `from ${ftIn(Math.ceil(cmToIn(HEIGHT_CM.min)))} to ${ftIn(Math.floor(cmToIn(HEIGHT_CM.max)))}`,
  };
};

const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

/** One line naming the group's bad fields and what to enter (shared 9.37), or undefined when none is bad. */
export const toolsGroupError = (
  bad: readonly ToolsFieldId[],
  units: UnitPrefs,
): string | undefined => {
  if (bad.length === 0) return undefined;
  if (bad.length === 1 && bad[0] === 'heightIn')
    return 'Height in inches needs a number, 0 or more.';
  const seen = new Set<string>();
  const parts = ORDER.filter((id) => bad.includes(id))
    .map((id) => asks(id, units))
    .filter((a) => !seen.has(a.word) && seen.add(a.word));
  const items = parts.map((a, i) =>
    i === 0 ? `${capital(a.word)} needs a number ${a.range}` : `${a.word} ${a.range}`,
  );
  const last = items.pop() ?? '';
  return `${items.length === 0 ? last : `${items.join(', ')} and ${last}`}.`;
};
