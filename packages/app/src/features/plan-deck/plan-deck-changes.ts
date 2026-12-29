import type { Food, PlanDiff, PlanDrift, PlanItem, PlanOp, PortionUnit } from '@gymos/contracts';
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
  insteadOf?: string;
};
export type DroppedOption = OptionAt & { day?: number };
export type PlanChanges = {
  saved: Readonly<Record<string, SavedChange>>;
  drops: readonly DroppedOption[];
  added: readonly AddedFood[];
  next: number;
};

export const NO_CHANGES: PlanChanges = { saved: {}, drops: [], added: [], next: 1 };

export const goneOf = ({ drops }: PlanChanges): OptionAt[] =>
  drops.flatMap(({ mealIndex, day }) => (day === undefined ? [] : [{ mealIndex, option: day }]));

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
  const swap = stepsOf(c, id).findLast((s) => 'swap' in s);
  const before = swap === undefined ? [] : [swap];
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

export const numberNow = (
  c: PlanChanges,
  { mealIndex, day }: Pick<PlanItem, 'mealIndex' | 'day'>,
): number | null => {
  const gone = goneOf(c).filter((g) => g.mealIndex === mealIndex);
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
    drops: [...c.drops, { mealIndex, option, ...(day === undefined ? {} : { day }) }],
    added: c.added
      .filter((a) => a.mealIndex !== mealIndex || a.option !== option)
      .map((a) =>
        a.mealIndex === mealIndex && a.option > option ? { ...a, option: a.option - 1 } : a,
      ),
  };
};

export type ChangeKind = 'step' | 'swap' | 'remove';

export const isInList = (c: PlanChanges, id: string, kind: ChangeKind): boolean => {
  const change = c.saved[id];
  if (c.added.some((a) => a.id === id)) return true;
  if (change === undefined || change === 'removed') return false;
  if (kind === 'step') return change.length >= (swappedTo(change) === null ? 1 : 2);
  return kind === 'remove' || portionOf(change) === null;
};

export const planOps = (c: PlanChanges): PlanOp[] => [
  ...Object.entries(c.saved).flatMap(([itemId, change]): PlanOp[] =>
    change === 'removed'
      ? [{ op: 'remove', itemId }]
      : change.map((s) =>
          'swap' in s
            ? { op: 'swap', itemId, foodId: s.swap.id }
            : { op: 'set-portion', itemId, portionGrams: s.grams },
        ),
  ),
  ...goneOf(c)
    .sort((a, b) => b.option - a.option)
    .map(({ mealIndex, option }): PlanOp => ({ op: 'remove-option', mealIndex, option })),
  ...[...c.added]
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

export const isLonger = (next: PlanChanges, now: PlanChanges): boolean => {
  const size = planOps(next).length;
  return size > MOST_CHANGES && size > planOps(now).length;
};

export const opsInBoth = (one: PlanChanges, other: PlanChanges): number => {
  const ops = new Set(planOps(other).map((op) => JSON.stringify(op)));
  return planOps(one).filter((op) => ops.has(JSON.stringify(op))).length;
};

const holds = (change: SavedChange | undefined, foodId: string): boolean =>
  change !== undefined &&
  change !== 'removed' &&
  change.some((s) => 'swap' in s && s.swap.id === foodId);

const withoutGap = (c: PlanChanges, saved: readonly PlanItem[], mealIndex: number): PlanChanges => {
  const added = c.added.filter((a) => a.mealIndex === mealIndex);
  const held = new Set<number | null>([
    ...saved
      .filter((i) => i.mealIndex === mealIndex && c.saved[i.id] !== 'removed')
      .map((i) => numberNow(c, i)),
    ...added.map((a) => a.option),
  ]);
  held.delete(null);
  if (held.size === 0) {
    const back = c.drops.findLastIndex((d) => d.mealIndex === mealIndex && d.day !== undefined);
    const foods = saved.filter((i) => i.mealIndex === mealIndex).map((i) => i.id);
    return back === -1
      ? { ...c, saved: without(c.saved, (id) => foods.includes(id)) }
      : { ...c, drops: c.drops.filter((d, i) => d.mealIndex !== mealIndex || i < back) };
  }
  const order = [...held].sort((a, b) => (a ?? 0) - (b ?? 0));
  return {
    ...c,
    added: c.added.map((a) =>
      a.mealIndex === mealIndex ? { ...a, option: order.indexOf(a.option) + 1 } : a,
    ),
  };
};

export const withoutRefused = (
  asked: PlanChanges,
  taken: PlanChanges,
  saved: readonly PlanItem[],
  foodId: string,
): PlanChanges => {
  const swapped = Object.keys(asked.saved).filter(
    (id) => holds(asked.saved[id], foodId) && !holds(taken.saved[id], foodId),
  );
  const isNew = (a: AddedFood) =>
    a.food.id === foodId && taken.added.find((t) => t.id === a.id)?.food.id !== foodId;
  const refused = asked.added.filter(isNew);
  const isBack = (id: string) =>
    refused.some((a) => a.insteadOf === id && taken.added.every((t) => t.id !== a.id));
  if (swapped.length === 0 && refused.length === 0) return asked;
  const left: PlanChanges = {
    ...asked,
    saved: {
      ...without(asked.saved, (id) => swapped.includes(id) || isBack(id)),
      ...without(taken.saved, (id) => !swapped.includes(id)),
    },
    added: asked.added.flatMap((a) => {
      if (!isNew(a)) return [a];
      const before = taken.added.find((t) => t.id === a.id);
      return before === undefined ? [] : [{ ...before, option: a.option }];
    }),
  };
  return [...new Set(refused.map((a) => a.mealIndex))].reduce(
    (c, mealIndex) => withoutGap(c, saved, mealIndex),
    left,
  );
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
): PlanItem[] | null => {
  const known = new Set(saved.map((i) => i.id));
  const left = [...added];
  const ids = new Map<string, string>();
  for (const i of [...answer].sort((a, b) => a.position - b.position)) {
    if (known.has(i.id)) continue;
    const at = left.findIndex(
      (a) => a.mealIndex === i.mealIndex && a.option === i.day && a.food.id === i.foodId,
    );
    const [mine] = at === -1 ? [] : left.splice(at, 1);
    if (mine === undefined) return null;
    ids.set(i.id, mine.id);
  }
  return answer.map((i) => ({ ...i, id: ids.get(i.id) ?? i.id }));
};

export const sameFoods = (one: readonly PlanItem[], other: readonly PlanItem[]): boolean =>
  one.length === other.length &&
  one.every((i) =>
    other.some(
      (o) =>
        o.id === i.id &&
        o.foodId === i.foodId &&
        o.portionGrams === i.portionGrams &&
        o.mealIndex === i.mealIndex &&
        o.day === i.day,
    ),
  );

export const isListSaved = (
  plan: readonly PlanItem[],
  saved: readonly PlanItem[],
  list: PlanChanges,
): boolean => {
  const asked = [
    ...saved.flatMap((item) => {
      const day = numberNow(list, item);
      const change = list.saved[item.id];
      if (day === null || change === 'removed') return [];
      const swap = swappedTo(change);
      const grams = portionOf(change)?.grams ?? (swap === null ? item.portionGrams : null);
      return [{ ...item, day, foodId: swap?.id ?? item.foodId, grams }];
    }),
    ...list.added.map(({ id, mealIndex, option, food, portion }) => ({
      id,
      mealIndex,
      day: option,
      foodId: food.id,
      grams: 'grams' in portion ? portion.grams : null,
    })),
  ];
  return (
    plan.length === asked.length &&
    asked.every((food) =>
      plan.some(
        (i) =>
          i.id === food.id &&
          i.foodId === food.foodId &&
          i.mealIndex === food.mealIndex &&
          i.day === food.day &&
          (food.grams === null || i.portionGrams === food.grams),
      ),
    )
  );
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

export const withoutDrops = (
  entries: PlanDiff['entries'],
  { drops }: PlanChanges,
): PlanDiff['entries'] =>
  drops.reduce(
    (left, gone) =>
      movedUp(
        left,
        gone,
        (e) => e,
        (e, option) => ({ ...e, option }),
      ),
    entries,
  );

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
