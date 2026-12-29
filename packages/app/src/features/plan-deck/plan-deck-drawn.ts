import type { PlanDrift, PlanItem } from '@gymos/contracts';
import { numberNow, portionOf, swappedTo, type PlanChanges } from './plan-deck-changes';

export type DrawnFood = Pick<
  PlanItem,
  'id' | 'day' | 'mealIndex' | 'mealSlot' | 'foodId' | 'foodName' | 'unit' | 'position'
> & { amount: number | null; kcal: number | null; isOpen: boolean };

export type DrawnPlan = {
  foods: readonly DrawnFood[];
  drift: PlanDrift;
  open: ReadonlySet<string>;
};

const keyOf = ({ mealIndex, day }: Pick<DrawnFood, 'mealIndex' | 'day'>): string =>
  `${mealIndex}.${day}`;

export const answeredFood = (i: PlanItem): DrawnFood => ({
  id: i.id,
  day: i.day,
  mealIndex: i.mealIndex,
  mealSlot: i.mealSlot,
  foodId: i.foodId,
  foodName: i.foodName,
  unit: i.unit,
  position: i.position,
  amount: i.amount,
  kcal: i.macros.kcal,
  isOpen: false,
});

type Answered = { items: readonly PlanItem[]; drift: PlanDrift };
type Asked = {
  list: PlanChanges;
  checked: PlanChanges;
  base: readonly PlanItem[];
  page: Answered;
};

const savedFoods = ({ list, checked, base, page }: Asked): DrawnFood[] =>
  base.flatMap((item) => {
    const day = numberNow(list, item);
    const change = list.saved[item.id];
    if (day === null || change === 'removed') return [];
    const last = page.items.find((i) => i.id === item.id);
    const known = last ?? (change === undefined ? item : undefined);
    if (known !== undefined && change === checked.saved[item.id])
      return [{ ...answeredFood(known), day }];
    const swap = swappedTo(change);
    const foodId = swap?.id ?? item.foodId;
    return [
      {
        ...answeredFood(item),
        day,
        foodId,
        foodName: swap?.name ?? item.foodName,
        unit: swap?.unit ?? item.unit,
        amount: portionOf(change)?.amount ?? (swap === null ? item.amount : null),
        kcal: last?.foodId === foodId ? last.macros.kcal : null,
        isOpen: true,
      },
    ];
  });

const addedFoods = ({ list, checked, base, page }: Asked): DrawnFood[] => {
  const after = Math.max(0, ...base.map((i) => i.position)) + 1;
  return list.added.map(({ id, mealIndex, mealSlot, option, food, portion }, at) => {
    const place = { id, day: option, mealIndex, mealSlot, position: after + at };
    const last = page.items.find((i) => i.id === id);
    const isAnswered = checked.added.some((a) => a.id === id && a.portion === portion);
    if (last !== undefined && isAnswered) return { ...answeredFood(last), ...place };
    return {
      ...place,
      foodId: food.id,
      foodName: food.name,
      unit: food.unit,
      amount: 'amount' in portion ? portion.amount : null,
      kcal: last?.foodId === food.id ? last.macros.kcal : null,
      isOpen: true,
    };
  });
};

const removedSince = ({ list, checked, base }: Asked): string[] => [
  ...base.flatMap((item) => {
    const day = numberNow(list, item);
    const isNew = list.saved[item.id] === 'removed' && checked.saved[item.id] !== 'removed';
    return isNew && day !== null ? [`${item.mealIndex}.${day}`] : [];
  }),
  ...checked.added
    .filter((a) => list.added.every((n) => n.id !== a.id))
    .map((a) => `${a.mealIndex}.${a.option}`),
];

export const drawnPlan = (asked: Asked): DrawnPlan => {
  const { items, drift } = asked.page;
  const foods = [...savedFoods(asked), ...addedFoods(asked)];
  const before = new Map<string, number>();
  for (const { id, mealIndex, day } of foods) {
    const last = items.find((i) => i.id === id);
    if (last !== undefined) before.set(`${mealIndex}.${last.day}`, day);
  }
  const moved = <T extends { mealIndex: number; day: number }>(all: readonly T[]): T[] =>
    all.flatMap((one) => {
      const day = before.get(keyOf(one));
      return day === undefined ? [] : [{ ...one, day }];
    });
  return {
    foods,
    open: new Set([...foods.filter((f) => f.isOpen).map(keyOf), ...removedSince(asked)]),
    drift: {
      ...drift,
      options: drift.options.flatMap((o) => {
        const option = before.get(`${o.mealIndex}.${o.option}`);
        return option === undefined ? [] : [{ ...o, option }];
      }),
      allergens: { ...drift.allergens, conflicts: moved(drift.allergens.conflicts) },
      ruleConflicts: moved(drift.ruleConflicts),
    },
  };
};
