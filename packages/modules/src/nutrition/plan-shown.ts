export type ShownFood = { readonly id: string; readonly foodId: string };

export const sameShownOption = (
  shown: readonly ShownFood[],
  items: readonly ShownFood[],
): boolean =>
  shown.length === items.length &&
  items.every((item) => shown.some((s) => s.id === item.id && s.foodId === item.foodId));
