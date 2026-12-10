import {
  bmr as calcBmr,
  tdee as calcTdee,
  type ActivityLevel,
  type GoalPreset,
  type GoalRate,
  type Sex,
} from '@gymos/core/nutrition';
import { formatWeight, parseWeight, type UnitPrefs } from '@gymos/core/units';
import { ACTIVITY_LEVELS } from '../../lib/activity-levels';
import { bmiCategory, bmiOf, type BmiCategory } from '../../lib/bmi';
import { parsePositive, resolveHeightCmInput } from '../../lib/height-units';
import { macroGrams, macroPreset } from '../../lib/macro-split';
import { buildPaceControlView, type PaceControlView } from '../../lib/pace-control';

/**
 * What each calculator shows (Tools 5.3), worked out from the inputs as text. Every number is the engine's
 * (`packages/core` through `buildPaceControlView`) or the shipped calculator's (`lib/bmi.ts`,
 * `lib/macro-split.ts`); this file only words and formats them.
 */

export const TOOLS_DASH = '–';
const MINUS = '−';
const NBSP = ' ';
// The same grouping as `lib/format` and the pace value line (en-PK), not the runtime's locale.
const KCAL = new Intl.NumberFormat('en-PK', { maximumFractionDigits: 0 });
const WEEKLY = new Intl.NumberFormat('en-PK', { maximumFractionDigits: 2 });
const kcal = (n: number) => KCAL.format(n);

export type ToolsTone = 'flag' | 'over' | null;
export type ToolsLine = { tone: ToolsTone; text: string };
export type ToolsRow = { name: string; small?: string; value: string; current?: boolean };

export type ToolsTdeeInput = {
  weight: string;
  heightCm: string;
  heightFt: string;
  heightIn: string;
  age: string;
  sex: Sex;
  activity: ActivityLevel;
  preset: GoalPreset;
  rate: GoalRate;
  targetKcal: number | null;
  units: UnitPrefs;
  weeklyDeltaForRate: (rate: GoalRate) => number | undefined;
};

export type ToolsTdeeView = {
  target: string;
  line: ToolsLine;
  side: { label: string; value: string }[];
  rows: ToolsRow[];
  pace: PaceControlView | null;
  /** TDEE as a number, where the calorie slider's filled part starts (shared 9.35). */
  tdeeKcal: number | null;
};

const activityName = (activity: ActivityLevel): string => {
  const row = ACTIVITY_LEVELS.find((level) => Number(level.value) === activity);
  if (row === undefined) throw new Error(`Unknown activity level: ${activity}`);
  return row.label;
};

const signed = (n: number) => (n < 0 ? `${MINUS}${kcal(-n)}` : n > 0 ? `+${kcal(n)}` : '0');

/** "−0.48 kg a week" in the coach's unit, or null when the pace makes no change. */
const weeklyWords = (kgPerWeek: number, unit: UnitPrefs['weight']): string | null => {
  const shown = formatWeight(Math.abs(kgPerWeek), unit, 2);
  if (shown.value === 0) return null;
  return `${kgPerWeek < 0 ? MINUS : '+'}${WEEKLY.format(shown.value)}${NBSP}${shown.unit} a week`;
};

export const toolsTdeeView = (input: ToolsTdeeInput): ToolsTdeeView => {
  const w = parsePositive(input.weight);
  const weightKg = w !== null ? parseWeight(w, input.units.weight) : null;
  const heightCm = resolveHeightCmInput(input.units.height, {
    cm: input.heightCm,
    ft: input.heightFt,
    inches: input.heightIn,
  });
  const ageYears = parsePositive(input.age);
  const multiplier = `BMR × ${input.activity}, ${activityName(input.activity).toLowerCase()}`;
  if (weightKg === null || heightCm === null || ageYears === null)
    return {
      target: TOOLS_DASH,
      line: { tone: null, text: 'Enter weight, height and age.' },
      side: [
        { label: 'BMR', value: TOOLS_DASH },
        { label: 'TDEE', value: TOOLS_DASH },
      ],
      rows: [
        { name: 'BMR', small: 'Mifflin–St Jeor', value: TOOLS_DASH },
        { name: 'TDEE', small: multiplier, value: TOOLS_DASH },
        { name: 'Change', value: TOOLS_DASH },
      ],
      pace: null,
      tdeeKcal: null,
    };
  const body = { sex: input.sex, ageYears, heightCm, weightKg, activity: input.activity };
  const bmrKcal = Math.round(calcBmr(body));
  const tdeeKcal = Math.round(calcTdee(body));
  const pace = buildPaceControlView({
    ...body,
    preset: input.preset,
    rate: input.rate,
    ...(input.targetKcal !== null ? { targetKcal: input.targetKcal } : {}),
    weeklyDeltaForRate: input.weeklyDeltaForRate,
  });
  const weekly = weeklyWords(pace.expectedWeeklyDeltaKg, input.units.weight);
  let line: ToolsLine = { tone: null, text: weekly ?? 'At TDEE' };
  if (pace.warning === 'floor') line = { tone: 'flag', text: 'Below the minimum' };
  else if (pace.warning === 'beyond') line = { tone: 'over', text: 'Beyond Aggressive' };
  // ponytail: the change is the engine's target less its TDEE, both already the engine's; no formula here.
  const change = pace.value - tdeeKcal;
  const pct = Math.round((change / tdeeKcal) * 100);
  return {
    target: kcal(pace.value),
    line,
    side: [
      { label: 'BMR', value: kcal(bmrKcal) },
      { label: 'TDEE', value: kcal(tdeeKcal) },
    ],
    rows: [
      { name: 'BMR', small: 'Mifflin–St Jeor', value: `${kcal(bmrKcal)} kcal` },
      { name: 'TDEE', small: multiplier, value: `${kcal(tdeeKcal)} kcal` },
      {
        name: 'Change',
        small: change === 0 ? 'At TDEE' : `${pace.label} pace, ${signed(pct)}% of TDEE`,
        value: `${signed(change)} kcal a day`,
      },
    ],
    pace,
    tdeeKcal,
  };
};

/** The four bands of the scale and the working (shared 9.38, Tools 5.3). */
export const BMI_BANDS = [
  { name: 'Underweight', range: 'under 18.5', from: 15, to: 18.5, tone: 'over' },
  { name: 'Normal', range: '18.5 to 24.9', from: 18.5, to: 25, tone: 'ink2' },
  { name: 'Overweight', range: '25 to 29.9', from: 25, to: 30, tone: 'over' },
  { name: 'Obese', range: '30 and over', from: 30, to: 40, tone: 'flag' },
] as const satisfies readonly {
  name: BmiCategory;
  range: string;
  from: number;
  to: number;
  tone: string;
}[];

const BMI_ICON: Record<BmiCategory, { icon: 'check' | 'alert'; tone: 'ink2' | 'over' | 'flag' }> = {
  Underweight: { icon: 'alert', tone: 'over' },
  Normal: { icon: 'check', tone: 'ink2' },
  Overweight: { icon: 'alert', tone: 'over' },
  Obese: { icon: 'alert', tone: 'flag' },
};

export type ToolsBmiView = {
  value: string;
  category: BmiCategory | null;
  look: (typeof BMI_ICON)[BmiCategory] | null;
  /** Where the marker sits on the scale, 0 to 1; null hides it. */
  marker: number | null;
  line: string;
};

export const toolsBmiView = (
  input: { weight: string; heightCm: string; heightFt: string; heightIn: string },
  units: UnitPrefs,
): ToolsBmiView => {
  const w = parsePositive(input.weight);
  const weightKg = w !== null ? parseWeight(w, units.weight) : null;
  const heightCm = resolveHeightCmInput(units.height, {
    cm: input.heightCm,
    ft: input.heightFt,
    inches: input.heightIn,
  });
  const bmi = bmiOf(weightKg, heightCm);
  if (bmi === null)
    return {
      value: TOOLS_DASH,
      category: null,
      look: null,
      marker: null,
      line: 'Enter weight and height.',
    };
  const category = bmiCategory(bmi);
  return {
    value: bmi.toFixed(1),
    category,
    look: BMI_ICON[category],
    marker: Math.min(1, Math.max(0, (bmi - 15) / 25)),
    line: category,
  };
};

export type ToolsMacroPart = {
  name: 'Protein' | 'Fat' | 'Carbs';
  grams: string;
  share: number;
  kcal: string;
  kcalLine: string;
};

export const toolsMacroView = (presetId: string, kcalRaw: string) => {
  const preset = macroPreset(presetId);
  const calories = parsePositive(kcalRaw);
  const grams = calories !== null ? macroGrams(calories, preset) : null;
  const part = (
    name: ToolsMacroPart['name'],
    g: number | undefined,
    share: number,
    perGram: number,
  ): ToolsMacroPart => ({
    name,
    grams: g === undefined ? TOOLS_DASH : kcal(g),
    share,
    kcal: calories === null ? TOOLS_DASH : `${kcal(Math.round((calories * share) / 100))} kcal`,
    kcalLine: `${share}% of the day, at ${perGram} kcal per gram`,
  });
  return {
    label: preset.label,
    detail: `protein ${preset.proteinPct}%, fat ${preset.fatPct}%, carbs ${preset.carbPct}%`,
    empty: grams === null,
    parts: [
      part('Protein', grams?.protein, preset.proteinPct, 4),
      part('Fat', grams?.fat, preset.fatPct, 9),
      part('Carbs', grams?.carb, preset.carbPct, 4),
    ],
  };
};
export type ToolsMacroView = ReturnType<typeof toolsMacroView>;

/** What the live region says once the numbers are still (Tools 9.2). */
export const toolsSay = (
  view:
    | { calc: 'tdee'; tdee: ToolsTdeeView }
    | { calc: 'bmi'; bmi: ToolsBmiView }
    | { calc: 'macros'; macros: ToolsMacroView },
): string => {
  if (view.calc === 'bmi')
    return view.bmi.category === null
      ? 'No BMI yet. Enter weight and height.'
      : `BMI ${view.bmi.value}, ${view.bmi.category.toLowerCase()}.`;
  if (view.calc === 'macros') {
    if (view.macros.empty) return 'No grams yet. Enter the daily calories.';
    const [p, f, c] = view.macros.parts;
    return `Protein ${p?.grams} grams, fat ${f?.grams} grams, carbs ${c?.grams} grams.`;
  }
  const t = view.tdee;
  if (t.pace === null) return 'No target yet. Enter weight, height and age.';
  const said = `Target ${t.target} kcal a day. BMR ${t.side[0]?.value}, TDEE ${t.side[1]?.value}.`;
  return t.pace.warning === 'beyond' || t.pace.warning === 'floor'
    ? `${said} ${t.pace.helper}`
    : said;
};
