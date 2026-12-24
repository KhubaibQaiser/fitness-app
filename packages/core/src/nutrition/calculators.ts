import { KCAL_PER_G } from './layer1';

/** The WHO adult categories, as the Tools BMI calculator has always cut them. */
export type BmiCategory = 'Underweight' | 'Normal' | 'Overweight' | 'Obese';

const UNDERWEIGHT_BMI = 18.5;
const LOWEST_TARGET_BMI = 16;
const TARGET_FLOORS_FROM_AGE = 19;

export const bmiCategory = (bmi: number): BmiCategory => {
  if (bmi < UNDERWEIGHT_BMI) return 'Underweight';
  if (bmi < 25) return 'Normal';
  if (bmi < 30) return 'Overweight';
  return 'Obese';
};

/** BMI from kilograms and centimetres, or null without both or when the result is not finite. */
export const bmiOf = (weightKg: number | null, heightCm: number | null): number | null => {
  if (weightKg === null || heightCm === null || !(heightCm > 0)) return null;
  const heightM = heightCm / 100;
  const bmi = weightKg / (heightM * heightM);
  return Number.isFinite(bmi) ? bmi : null;
};

const kgAtBmi = (bmi: number, heightCm: number): number => {
  const tenths = Math.round(heightCm * 10);
  return Math.ceil((bmi * tenths * tenths) / 10_000) / 100;
};

const isCalendarDate = (text: string): boolean => {
  const at = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(at.getTime()) && at.toISOString().slice(0, 10) === text;
};

const isUnderAge = (dob: string, today: string): boolean =>
  today < `${Number(dob.slice(0, 4)) + TARGET_FLOORS_FROM_AGE}${dob.slice(4)}`;

export type TargetWeightFloors = { refusedUnderKg: number; underweightUnderKg: number };

export const targetWeightFloors = (
  heightCm: number | null,
  dob: string | null,
  today: string,
): TargetWeightFloors | null => {
  if (heightCm === null) return null;
  if (dob !== null && isCalendarDate(dob) && isUnderAge(dob, today)) return null;
  return {
    refusedUnderKg: kgAtBmi(LOWEST_TARGET_BMI, heightCm),
    underweightUnderKg: kgAtBmi(UNDERWEIGHT_BMI, heightCm),
  };
};

export type MacroPreset = {
  id: string;
  label: string;
  proteinPct: number;
  fatPct: number;
  carbPct: number;
};

/** The Tools macro split presets. */
export const MACRO_PRESETS = [
  { id: 'balanced', label: 'Balanced', proteinPct: 30, fatPct: 30, carbPct: 40 },
  { id: 'high-protein', label: 'High protein', proteinPct: 40, fatPct: 30, carbPct: 30 },
  { id: 'low-carb', label: 'Low carb', proteinPct: 40, fatPct: 40, carbPct: 20 },
] as const satisfies readonly MacroPreset[];

export type MacroPresetId = (typeof MACRO_PRESETS)[number]['id'];

export const macroPreset = (id: string): (typeof MACRO_PRESETS)[number] => {
  const preset = MACRO_PRESETS.find((p) => p.id === id);
  if (preset === undefined) throw new Error(`Unknown macro preset: ${id}`);
  return preset;
};

export type MacroPart = { grams: number; kcal: number };

/**
 * Grams of each macro for a day's calories at a preset's shares, rounded to the gram, and the kcal those
 * rounded grams carry (`KCAL_PER_G`), so the two always agree.
 */
export const macroSplit = (
  calories: number,
  preset: MacroPreset,
): { protein: MacroPart; fat: MacroPart; carbs: MacroPart } => {
  const part = (pct: number, perGram: number): MacroPart => {
    const grams = Math.round((calories * (pct / 100)) / perGram);
    return { grams, kcal: grams * perGram };
  };
  return {
    protein: part(preset.proteinPct, KCAL_PER_G.protein),
    fat: part(preset.fatPct, KCAL_PER_G.fat),
    carbs: part(preset.carbPct, KCAL_PER_G.carbs),
  };
};

/**
 * The day's change from TDEE: the target less the TDEE as shown (rounded to the kcal), and that over the shown
 * TDEE as a whole percent. `pct` is null when the shown TDEE is not a number above 0.
 */
export const calorieChange = (
  tdeeKcal: number,
  targetKcal: number,
): { kcal: number; pct: number | null } => {
  const shownTdee = Math.round(tdeeKcal);
  const kcal = Math.round(targetKcal) - shownTdee;
  const pct =
    Number.isFinite(shownTdee) && shownTdee > 0 ? Math.round((kcal / shownTdee) * 100) : null;
  return { kcal, pct };
};

export type MacroEnergyShare = { kcal: number; pct: number };

/**
 * Each macro's energy (grams times `KCAL_PER_G`) and its whole-percent share of the macros' own energy sum, which
 * can differ from a plan's stated kcal total. The percents use largest-remainder rounding, so they always add to
 * exactly 100 (ties go to protein, then carbs, then fat), and are all 0 when every gram is 0.
 */
export const macroEnergyShares = (g: {
  proteinG: number;
  carbsG: number;
  fatG: number;
}): { protein: MacroEnergyShare; carbs: MacroEnergyShare; fat: MacroEnergyShare } => {
  const at = <T>(f: (i: 0 | 1 | 2) => T): readonly [T, T, T] => [f(0), f(1), f(2)];
  const kcal = [
    g.proteinG * KCAL_PER_G.protein,
    g.carbsG * KCAL_PER_G.carbs,
    g.fatG * KCAL_PER_G.fat,
  ] as const;
  const total = kcal[0] + kcal[1] + kcal[2];
  const exact = at((n) => (total > 0 ? (kcal[n] / total) * 100 : 0));
  const whole = at((n) => Math.floor(exact[n]));
  const left = total > 0 ? 100 - whole[0] - whole[1] - whole[2] : 0;
  // The `left` largest fractional parts take one more each; ties keep protein, carbs, fat order.
  const order = ([0, 1, 2] as const)
    .slice()
    .sort((a, b) => exact[b] - whole[b] - (exact[a] - whole[a]) || a - b);
  const pct = at((n) => whole[n] + (order.indexOf(n) < left ? 1 : 0));
  return {
    protein: { kcal: kcal[0], pct: pct[0] },
    carbs: { kcal: kcal[1], pct: pct[1] },
    fat: { kcal: kcal[2], pct: pct[2] },
  };
};
