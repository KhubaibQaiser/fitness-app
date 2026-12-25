import type { Food, PlanDrift, PlanItem, PlanOp, PortionUnit } from '@gymos/contracts';
import { portionGrams } from './plan-deck-amount';

export const MOST_CHANGES = 50;

type OptionAt = { mealIndex: number; option: number };
type PickedFood = Pick<Food, 'id' | 'name' | 'unit'>;
type Portion = { amount: number; grams: number };
export type Step = { swap: PickedFood } | Portion;
export type SavedChange = 'removed' | readonly Step[];
export type AddedFood = OptionAt & {
  id: string;
  mealSlot: PlanItem['mealSlot'];
  food: PickedFood;
  portion: Portion | { kcal: number };
};
export type PlanChanges = {
  saved: Readonly<Record<string, SavedChange>>;
  gone: readonly OptionAt[];
  drops: readonly OptionAt[];
  added: readonly AddedFood[];
  next: number;
};

export const NO_CHANGES: PlanChanges = { saved: {}, gone: [], drops: [], added: [], next: 1 };

const without = <T>(all: Readonly<Record<string, T>>, isOut: (id: string) => boolean) =>
  Object.fromEntries(Object.entries(all).filter(([id]) => !isOut(id)));

const stepsOf = (c: PlanChanges, id: string): readonly Step[] => {
  const change = c.saved[id];
  return change === undefined || change === 'removed' ? [] : change;
};

export const swappedTo = (change: SavedChange | undefined): PickedFood | null =>
  change === undefined || change === 'removed'
    ? null
    : change.reduce<PickedFood | null>((food, s) => ('swap' in s ? s.swap : food), null);

export const portionOf = (change: SavedChange | undefined): Portion | null => {
  const last = change === 'removed' ? undefined : change?.at(-1);
  return last === undefined || 'swap' in last ? null : last;
};

const savedWith = (c: PlanChanges, id: string, steps: SavedChange): PlanChanges => ({
  ...c,
  saved: steps.length === 0 ? without(c.saved, (x) => x === id) : { ...c.saved, [id]: steps },
});

const addedWith = (
  c: PlanChanges,
  id: string,
  change: (a: AddedFood) => AddedFood,
): PlanChanges | null =>
  c.added.some((a) => a.id === id)
    ? { ...c, added: c.added.map((a) => (a.id === id ? change(a) : a)) }
    : null;

export const withAmount = (
  c: PlanChanges,
  saved: readonly PlanItem[],
  id: string,
  amount: number,
  unit: PortionUnit,
): PlanChanges => {
  const portion = { amount, grams: portionGrams(amount, unit) };
  const added = addedWith(c, id, (a) => ({ ...a, portion }));
  if (added !== null) return added;
  const steps = stepsOf(c, id);
  const before = portionOf(steps) === null ? steps : steps.slice(0, -1);
  const isSaved =
    before.length === 0 && saved.some((i) => i.id === id && i.portionGrams === portion.grams);
  return savedWith(c, id, isSaved ? [] : [...before, portion]);
};

export const withSwap = (
  c: PlanChanges,
  id: string,
  { id: foodId, name, unit }: PickedFood,
  kcal: number | null,
): PlanChanges => {
  const food = { id: foodId, name, unit };
  const added = addedWith(c, id, (a) => {
    if (kcal === null) throw new Error(`withSwap: no energy for the added food ${id}`);
    return { ...a, food, portion: { kcal } };
  });
  if (added !== null) return added;
  const steps = stepsOf(c, id);
  const last = steps.at(-1);
  const before = last !== undefined && 'swap' in last ? steps.slice(0, -1) : steps;
  return savedWith(c, id, [...before, { swap: food }]);
};

export const withAdded = (
  c: PlanChanges,
  { mealIndex, mealSlot, option }: OptionAt & Pick<AddedFood, 'mealSlot'>,
  { id, name, unit }: PickedFood,
  amount: number,
): PlanChanges => ({
  ...c,
  next: c.next + 1,
  added: [
    ...c.added,
    {
      id: `new-${c.next}`,
      mealIndex,
      mealSlot,
      option,
      food: { id, name, unit },
      portion: { amount, grams: portionGrams(amount, unit) },
    },
  ],
});

export const withoutFood = (c: PlanChanges, id: string): PlanChanges =>
  c.added.some((a) => a.id === id)
    ? { ...c, added: c.added.filter((a) => a.id !== id) }
    : savedWith(c, id, 'removed');

const numberNow = (c: PlanChanges, { mealIndex, day }: PlanItem): number | null => {
  const gone = c.gone.filter((g) => g.mealIndex === mealIndex);
  return gone.some((g) => g.option === day)
    ? null
    : day - gone.filter((g) => g.option < day).length;
};

export const canRemove = (
  list: PlanChanges,
  checked: PlanChanges,
  saved: readonly PlanItem[],
  id: string,
): boolean => {
  const staying = [
    ...saved
      .filter((i) => list.saved[i.id] !== 'removed')
      .map((i) => ({ id: i.id, mealIndex: i.mealIndex, option: numberNow(list, i) })),
    ...list.added.filter((a) => a.id === id || checked.added.some((c) => c.id === a.id)),
  ];
  const food = staying.find((f) => f.id === id);
  return (
    food !== undefined &&
    staying.some((f) => f.id !== id && f.mealIndex === food.mealIndex && f.option === food.option)
  );
};

export const withoutOption = (
  c: PlanChanges,
  saved: readonly PlanItem[],
  { mealIndex, option }: OptionAt,
): PlanChanges => {
  const foods = saved.filter((i) => i.mealIndex === mealIndex && numberNow(c, i) === option);
  const day = foods[0]?.day;
  return {
    ...c,
    saved: without(c.saved, (id) => foods.some((i) => i.id === id)),
    drops: [...c.drops, { mealIndex, option }],
    gone: day === undefined ? c.gone : [...c.gone, { mealIndex, option: day }],
    added: c.added
      .filter((a) => a.mealIndex !== mealIndex || a.option !== option)
      .map((a) =>
        a.mealIndex === mealIndex && a.option > option ? { ...a, option: a.option - 1 } : a,
      ),
  };
};

export const planOps = ({ saved, gone, added }: PlanChanges): PlanOp[] => [
  ...Object.entries(saved).flatMap(([itemId, change]): PlanOp[] =>
    change === 'removed'
      ? [{ op: 'remove', itemId }]
      : change.map((s) =>
          'swap' in s
            ? { op: 'swap', itemId, foodId: s.swap.id }
            : { op: 'set-portion', itemId, portionGrams: s.grams },
        ),
  ),
  ...[...gone]
    .sort((a, b) => b.option - a.option)
    .map(({ mealIndex, option }): PlanOp => ({ op: 'remove-option', mealIndex, option })),
  ...[...added]
    .sort((a, b) => a.option - b.option)
    .map(({ mealIndex, mealSlot, option, food, portion }): PlanOp => ({
      op: 'add',
      day: option,
      mealIndex,
      mealSlot,
      foodId: food.id,
      ...('kcal' in portion ? portion : { portionGrams: portion.grams }),
    })),
];

const holds = (change: SavedChange | undefined, foodId: string): boolean =>
  change !== undefined &&
  change !== 'removed' &&
  change.some((s) => 'swap' in s && s.swap.id === foodId);

export const withoutRefused = (
  asked: PlanChanges,
  taken: PlanChanges,
  foodId: string,
): PlanChanges => {
  const swapped = Object.keys(asked.saved).filter(
    (id) => holds(asked.saved[id], foodId) && !holds(taken.saved[id], foodId),
  );
  const isNew = (a: AddedFood) =>
    a.food.id === foodId && taken.added.find((t) => t.id === a.id)?.food.id !== foodId;
  if (swapped.length === 0 && !asked.added.some(isNew)) return asked;
  return {
    ...asked,
    saved: {
      ...without(asked.saved, (id) => swapped.includes(id)),
      ...without(taken.saved, (id) => !swapped.includes(id)),
    },
    added: asked.added.flatMap((a) => {
      if (!isNew(a)) return [a];
      const before = taken.added.find((t) => t.id === a.id);
      return before === undefined ? [] : [{ ...before, option: a.option }];
    }),
  };
};

export const refusedPlace = (
  c: PlanChanges,
  saved: readonly PlanItem[],
  foodId: string,
): (OptionAt & { id: string }) | null => {
  const added = c.added.find((a) => a.food.id === foodId);
  if (added !== undefined)
    return { id: added.id, mealIndex: added.mealIndex, option: added.option };
  const item = saved.find((i) => holds(c.saved[i.id], foodId));
  const option = item === undefined ? null : numberNow(c, item);
  return item === undefined || option === null
    ? null
    : { id: item.id, mealIndex: item.mealIndex, option };
};

export const placeAdded = (
  answer: readonly PlanItem[],
  saved: readonly PlanItem[],
  { added }: PlanChanges,
): PlanItem[] => {
  const known = new Set(saved.map((i) => i.id));
  const left = [...added];
  const ids = new Map<string, string>();
  for (const i of [...answer].sort((a, b) => a.position - b.position)) {
    if (known.has(i.id)) continue;
    const at = left.findIndex(
      (a) => a.mealIndex === i.mealIndex && a.option === i.day && a.food.id === i.foodId,
    );
    const [mine] = at === -1 ? [] : left.splice(at, 1);
    if (mine === undefined) throw new Error(`placeAdded: food ${i.foodId} is not in the list`);
    ids.set(i.id, mine.id);
  }
  return answer.map((i) => ({ ...i, id: ids.get(i.id) ?? i.id }));
};

const movedUp = <T>(
  all: readonly T[],
  { mealIndex, option }: OptionAt,
  at: (one: T) => OptionAt,
  to: (one: T, option: number) => T,
): T[] =>
  all.flatMap((one) => {
    const place = at(one);
    if (place.mealIndex !== mealIndex || place.option < option) return [one];
    return place.option === option ? [] : [to(one, place.option - 1)];
  });

const byDay = ({ mealIndex, day }: { mealIndex: number; day: number }) => ({
  mealIndex,
  option: day,
});
const toDay = <T>(one: T, day: number): T => ({ ...one, day });

export const dropOption = <Page extends { items: PlanItem[]; drift: PlanDrift }>(
  page: Page,
  gone: OptionAt,
): Page => ({
  ...page,
  items: movedUp(page.items, gone, byDay, toDay),
  drift: {
    ...page.drift,
    options: movedUp(
      page.drift.options,
      gone,
      (o) => o,
      (o, option) => ({ ...o, option }),
    ),
    allergens: {
      ...page.drift.allergens,
      conflicts: movedUp(page.drift.allergens.conflicts, gone, byDay, toDay),
    },
    ruleConflicts: movedUp(page.drift.ruleConflicts, gone, byDay, toDay),
  },
});
