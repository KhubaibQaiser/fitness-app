import {
  MEAL_TEMPLATES,
  mealTargets,
  withinBand,
  type MacroTargets,
  type Tolerances,
} from '@gymos/core/nutrition';
import { type Db, type schema as s } from '@gymos/db';
import { optionRefitter } from './plan-ops';

type MealCount = 3 | 4 | 5;
export type NewItem = Omit<typeof s.mealPlanItems.$inferInsert, 'planId'>;
export type OptionRef = { mealIndex: number; option: number };

export const copyOfItem = (item: NewItem): NewItem => ({
  day: item.day,
  mealIndex: item.mealIndex,
  mealSlot: item.mealSlot,
  mealName: item.mealName,
  foodId: item.foodId,
  portionGrams: item.portionGrams,
  macros: item.macros,
  macrosSource: item.macrosSource,
  prepNotes: item.prepNotes,
  position: item.position,
});

const optionTotals = (items: readonly NewItem[]) =>
  items.reduce(
    (sum, { macros }) => ({
      kcal: sum.kcal + macros.kcal,
      proteinG: sum.proteinG + macros.proteinG,
      fatG: sum.fatG + macros.fatG,
      carbsG: sum.carbsG + macros.carbsG,
    }),
    { kcal: 0, proteinG: 0, fatG: 0, carbsG: 0 },
  );

export const resizeOptions = async (
  db: Db,
  items: readonly NewItem[],
  mealCount: MealCount,
  targets: MacroTargets,
  tolerances: Tolerances,
): Promise<{ items: NewItem[]; notResized: OptionRef[] }> => {
  const template = MEAL_TEMPLATES[mealCount];
  const goals = mealTargets(template, targets);
  const refit = await optionRefitter(db, [...new Set(items.map((i) => i.foodId))]);
  const resized = new Map<NewItem, NewItem>();
  const notResized: OptionRef[] = [];
  for (const [mealIndex, { slot }] of template.entries()) {
    const goal = goals[mealIndex];
    if (goal === undefined) throw new Error(`meal ${mealIndex} has no target`);
    const ofMeal = items.filter((i) => i.mealIndex === mealIndex);
    for (const option of new Set(ofMeal.map((i) => i.day))) {
      const held = ofMeal.filter((i) => i.day === option);
      if (withinBand(optionTotals(held), goal, tolerances)) continue;
      const fitted = held.some((i) => i.macrosSource === 'coach_override')
        ? null
        : refit(slot, held, goal, tolerances);
      if (!fitted?.ok) {
        notResized.push({ mealIndex, option });
        continue;
      }
      for (const { foodId, portionGrams, macros } of fitted.value.items) {
        const item = held.find((i) => i.foodId === foodId);
        if (item === undefined) throw new Error(`food ${foodId} is not in the option`);
        resized.set(item, { ...item, portionGrams, macros });
      }
    }
  }
  return { items: items.map((i) => resized.get(i) ?? i), notResized };
};
