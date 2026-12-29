import { KCAL_PER_G } from '@gymos/core/nutrition';
import { type ServingUnit } from './foods';

export type PortionUnit = {
  name: string;
  grams: number;
  step: number;
  max: number | null;
  maxGrams: number | null;
};

const STEP_BY_UNIT = new Map([
  ['cup', 0.25],
  ['tbsp', 0.5],
  ['tsp', 0.5],
  ['slice', 0.5],
  ['bowl', 0.5],
  ['glass', 0.5],
]);

export const MAX_PORTION_GRAMS = 3000;
export const MAX_PORTION_KCAL = MAX_PORTION_GRAMS * KCAL_PER_G.fat;
const ENERGY_FREE_KCAL_PER_100G = 4;
const GRAM_STEP = 10;
const MAX_UNIT_WITHOUT_SERVING_GRAMS = 100;

const round = (value: number, places: number): number => Number(value.toFixed(places));

export const portionUnitOf = (
  serving: ServingUnit | undefined,
  maxUnits: number | null,
): PortionUnit => {
  const maxGrams =
    maxUnits === null
      ? null
      : round(maxUnits * (serving?.grams ?? MAX_UNIT_WITHOUT_SERVING_GRAMS), 1);
  return serving === undefined
    ? { name: 'g', grams: 1, step: GRAM_STEP, max: maxGrams, maxGrams }
    : {
        name: serving.name,
        grams: serving.grams,
        step: STEP_BY_UNIT.get(serving.name) ?? 1,
        max: maxUnits,
        maxGrams,
      };
};

export const amountIn = (unit: PortionUnit, portionGrams: number): number => {
  const amount = portionGrams / unit.grams;
  const nearestHalf = Math.round(amount * 2) / 2;
  return round(nearestHalf * unit.grams, 1) === portionGrams ? nearestHalf : round(amount, 2);
};

export const portionForKcal = (unit: PortionUnit, kcalPer100g: number, kcal: number): number => {
  const stepGrams = unit.grams * unit.step;
  const closest =
    kcalPer100g <= ENERGY_FREE_KCAL_PER_100G
      ? 1
      : Math.max(1, Math.round((kcal * 100) / (kcalPer100g * stepGrams)));
  const steps = Math.max(1, Math.min(closest, Math.floor(MAX_PORTION_GRAMS / stepGrams)));
  const grams = Math.min(steps * unit.step, unit.max ?? Infinity) * unit.grams;
  return round(Math.min(grams, MAX_PORTION_GRAMS), 1);
};
