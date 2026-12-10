import { KCAL_PER_G } from '@gymos/core/nutrition';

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

/** Grams of each macro for a day's calories at a preset's shares, rounded to the gram. */
export const macroGrams = (calories: number, preset: MacroPreset) => ({
  protein: Math.round((calories * (preset.proteinPct / 100)) / KCAL_PER_G.protein),
  fat: Math.round((calories * (preset.fatPct / 100)) / KCAL_PER_G.fat),
  carb: Math.round((calories * (preset.carbPct / 100)) / KCAL_PER_G.carbs),
});
