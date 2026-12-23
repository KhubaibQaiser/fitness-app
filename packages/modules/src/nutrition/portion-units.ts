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
