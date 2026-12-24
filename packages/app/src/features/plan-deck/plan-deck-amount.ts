export const STEP_G = 10;
export const MAX_G = 3000;
const START_G = 100;

export const stepped = (grams: number, direction: 1 | -1): number | null => {
  const next = Math.round((grams + direction * STEP_G) * 10) / 10;
  return next < STEP_G || next > MAX_G ? null : next;
};

export const startGrams = (food: { servingUnits: readonly { grams: number }[] }): number =>
  food.servingUnits[0]?.grams ?? START_G;
