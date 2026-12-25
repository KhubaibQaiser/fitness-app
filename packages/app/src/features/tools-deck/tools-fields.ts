import { kgToLb, parseWeight, type UnitPrefs } from '@gymos/core/units';
import { HEIGHT_ENDS, INCHES_RANGE, INCHES_SENTENCE, readHeight } from '../../lib/height-schema';
import { heightInUnit, weightInUnit } from '../../lib/typed-units';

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

// The API's ranges for a client's weight (`apps/api/src/schemas.ts`); age has none there.
const WEIGHT_KG = { min: 20, max: 400 };
const AGE = { min: 10, max: 120 };

const STARTS = { age: '30', heightCm: '175', heightFt: '5', heightIn: '9', kcal: '2200' };
const WEIGHT_STARTS = { kg: '75', lb: '165' };

export type ToolsTyped = Partial<ToolsFieldValues>;

export const toolsValues = (typed: ToolsTyped, units: UnitPrefs): ToolsFieldValues => ({
  ...STARTS,
  weight: WEIGHT_STARTS[units.weight],
  ...typed,
});

export const toolsInUnits = (typed: ToolsTyped, from: UnitPrefs, to: UnitPrefs): ToolsTyped => {
  const { heightCm, heightFt, heightIn, ...rest } = typed;
  const next: ToolsTyped = { ...rest };
  if (rest.weight !== undefined) next.weight = weightInUnit(rest.weight, from.weight, to.weight);
  if (from.height === to.height) return { ...typed, ...next };
  const wasTyped =
    from.height === 'cm'
      ? heightCm !== undefined
      : heightFt !== undefined || heightIn !== undefined;
  if (!wasTyped) return next;
  const shown = toolsValues(typed, from);
  const height = heightInUnit(
    { cm: shown.heightCm, ft: shown.heightFt, inches: shown.heightIn },
    from.height,
    to.height,
  );
  return to.height === 'cm'
    ? { ...next, heightCm: height.cm }
    : { ...next, heightFt: height.ft, heightIn: height.inches };
};

const HEIGHT_IDS: Record<UnitPrefs['height'], readonly ToolsFieldId[]> = {
  cm: ['heightCm'],
  ft_in: ['heightFt', 'heightIn'],
};

export const toolsMarksIn = (
  marked: readonly ToolsFieldId[],
  from: UnitPrefs,
  to: UnitPrefs,
): readonly ToolsFieldId[] =>
  marked.some((id) => HEIGHT_IDS[from.height].includes(id))
    ? [...marked, ...HEIGHT_IDS[to.height]]
    : marked;

const num = (raw: string): number => (raw.trim() === '' ? Number.NaN : Number(raw));
const within = (n: number, r: { min: number; max: number }) => n >= r.min && n <= r.max;
const inRange = (n: number, r: { min: number; max: number }) =>
  Number.isFinite(n) && within(n, r) ? n : null;

type BodyValues = Omit<ToolsFieldValues, 'kcal'>;

const heightOf = (values: BodyValues, unit: UnitPrefs['height']) =>
  readHeight(unit, { cm: values.heightCm, feet: values.heightFt, inches: values.heightIn });

/** The body the calculators work from, in kg, cm and years; null for a value missing or out of range. */
export const toolsBody = (values: BodyValues, units: UnitPrefs) => {
  const w = num(values.weight);
  return {
    weightKg: Number.isFinite(w) ? inRange(parseWeight(w, units.weight), WEIGHT_KG) : null,
    heightCm: heightOf(values, units.height).cm,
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
      return !heightOf(values, 'cm').bad.includes('cm');
    case 'heightFt':
      return !heightOf(values, 'ft_in').bad.includes('feet');
    case 'heightIn':
      return !heightOf(values, 'ft_in').bad.includes('inches');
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
  if (id === 'heightIn') return { word: 'inches', range: INCHES_RANGE };
  const { from, to } = HEIGHT_ENDS[units.height];
  return { word: 'height', range: `from ${from} to ${to}` };
};

const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

/** One line naming the group's bad fields and what to enter (shared 9.37), or undefined when none is bad. */
export const toolsGroupError = (
  bad: readonly ToolsFieldId[],
  units: UnitPrefs,
): string | undefined => {
  if (bad.length === 0) return undefined;
  if (bad.length === 1 && bad[0] === 'heightIn') return INCHES_SENTENCE;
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
