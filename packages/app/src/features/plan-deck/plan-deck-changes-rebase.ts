import type { PlanItem } from '@gymos/contracts';
import { placeAdded, type PlanChanges, type SavedChange, type Step } from './plan-deck-changes';

type Rebase = {
  list: PlanChanges;
  sent: PlanChanges;
  base: readonly PlanItem[];
  answer: readonly PlanItem[];
};

const isIn = ({ mealIndex, day }: PlanItem, gone: PlanChanges['gone'][number]): boolean =>
  gone.mealIndex === mealIndex && gone.option === day;

const removedSince = (
  { drops }: PlanChanges,
  sent: PlanChanges,
  answer: readonly PlanItem[],
): PlanChanges['gone'] => {
  const left = new Map<number, number[]>();
  return drops.slice(sent.drops.length).flatMap(({ mealIndex, option }) => {
    const order =
      left.get(mealIndex) ??
      [...new Set(answer.filter((i) => i.mealIndex === mealIndex).map((i) => i.day))].sort(
        (a, b) => a - b,
      );
    left.set(mealIndex, order);
    return order.splice(option - 1, 1).map((day) => ({ mealIndex, option: day }));
  });
};

const stepsSince = (
  now: readonly Step[],
  was: readonly Step[],
  { amount, portionGrams }: PlanItem,
): readonly Step[] | null => {
  const at = was.findIndex((step, i) => step !== now[i]);
  const before = was[at];
  if (before === undefined) return now.slice(was.length);
  const after = now[at];
  const isSwapNow = after !== undefined && 'swap' in after;
  if ('swap' in before) return isSwapNow ? now.slice(at) : null;
  return after === undefined || isSwapNow
    ? [{ amount, grams: portionGrams }, ...now.slice(at)]
    : now.slice(at);
};

const savedSince = (
  now: SavedChange | undefined,
  was: SavedChange | undefined,
  item: PlanItem,
): SavedChange | null => {
  if (now === 'removed') return now;
  return was === 'removed' ? null : stepsSince(now ?? [], was ?? [], item);
};

export const rebase = ({
  list,
  sent,
  base,
  answer,
}: Rebase): { list: PlanChanges; ids: ReadonlyMap<string, string> } | null => {
  const isBack = (id: string) =>
    sent.saved[id] === 'removed' &&
    list.saved[id] !== 'removed' &&
    base.some((i) => i.id === id && !list.gone.some((g) => isIn(i, g)));
  if (Object.keys(sent.saved).some(isBack)) return null;

  const gone = removedSince(list, sent, answer);
  const saved: Record<string, SavedChange> = {};
  const ids = new Map<string, string>();
  const again = new Set<string>();
  for (const [i, { id: mine }] of placeAdded(answer, base, sent).entries()) {
    const item = answer[i];
    if (item === undefined) throw new Error('rebase: the answer has lost a food');
    ids.set(mine, item.id);
    if (gone.some((g) => isIn(item, g))) continue;
    const before = base.find((b) => b.id === mine);
    const wasAdded = sent.added.find((a) => a.id === mine);
    const nowAdded = list.added.find((a) => a.id === mine);
    let change: SavedChange | null;
    if (before !== undefined) change = savedSince(list.saved[mine], sent.saved[mine], before);
    else if (nowAdded === undefined) change = 'removed';
    else if (nowAdded.portion === wasAdded?.portion) change = [];
    else if (nowAdded.food.id !== wasAdded?.food.id || 'kcal' in nowAdded.portion) {
      again.add(mine);
      ids.delete(mine);
      change = 'removed';
    } else change = [nowAdded.portion];
    if (change === null) return null;
    if (change.length > 0) saved[item.id] = change;
  }
  const isNewer = (id: string) => again.has(id) || sent.added.every((a) => a.id !== id);
  return { list: { ...list, saved, gone, added: list.added.filter((a) => isNewer(a.id)) }, ids };
};
