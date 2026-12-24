import { MEAL_TEMPLATES } from '@gymos/core/nutrition';

export const MEAL_COUNTS = [3, 4, 5] as const;
export type MealCount = (typeof MEAL_COUNTS)[number];
export const MEALS_DAY_NEW_PLAN: MealCount = 4;

export const MEALS_DAY_NAME: Record<MealCount, string> = {
  3: '3 meals',
  4: '4 meals, one snack',
  5: '5 meals, two snacks',
};

const NAME = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snack: 'Snack' } as const;

export const mealsDay = (count: MealCount) =>
  MEAL_TEMPLATES[count].map(({ slot, share }, i, day) => ({
    id: day.slice(i + 1).some((later) => later.slot === slot) ? `${slot}-first` : slot,
    slot,
    name: NAME[slot],
    share: Math.round(share * 100),
  }));
