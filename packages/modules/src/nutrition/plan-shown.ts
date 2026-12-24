export type ShownFood = { readonly id: string; readonly foodId: string };

export const sameShownOption = (
  shown: readonly ShownFood[],
  items: readonly ShownFood[],
): boolean =>
  shown.length === items.length &&
  items.every((item) => shown.some((s) => s.id === item.id && s.foodId === item.foodId));

export type ShownPortion = ShownFood & { readonly portionGrams: number };

const tenths = (grams: number): number => Math.round(grams * 10);

export const sameShownPlan = (
  shown: readonly ShownPortion[],
  items: readonly ShownPortion[],
): boolean => {
  const byId = new Map(shown.map((s) => [s.id, s]));
  return (
    shown.length === items.length &&
    items.every((item) => {
      const seen = byId.get(item.id);
      return (
        seen?.foodId === item.foodId && tenths(seen.portionGrams) === tenths(item.portionGrams)
      );
    })
  );
};
