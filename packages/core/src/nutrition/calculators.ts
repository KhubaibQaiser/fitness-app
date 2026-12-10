import { KCAL_PER_G } from './layer1';

/** The WHO adult categories, as the Tools BMI calculator has always cut them. */
export type BmiCategory = 'Underweight' | 'Normal' | 'Overweight' | 'Obese';

export const bmiCategory = (bmi: number): BmiCategory => {
  if (bmi < 18.5) return 'Underweight';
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
