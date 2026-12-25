import type { PlanItem, ShownFood, ShownPortion } from '@gymos/contracts';
import type { PlanDeckSheetEdit } from './plan-deck-view';

export const shownOption = (
  items: readonly PlanItem[],
  { mealIndex, option }: Pick<PlanDeckSheetEdit, 'mealIndex' | 'option'>,
): ShownFood[] =>
  items
    .filter((i) => i.mealIndex === mealIndex && i.day === option)
    .map(({ id, foodId }) => ({ id, foodId }));

export const shownPortions = (items: readonly PlanItem[]): ShownPortion[] =>
  items.map(({ id, foodId, portionGrams }) => ({ id, foodId, portionGrams }));

export type OwnChange = (foods: ShownFood[]) => ShownFood[];
