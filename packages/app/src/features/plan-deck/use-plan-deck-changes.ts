'use client';

import { useEffect, useRef, useState } from 'react';
import {
  uuid,
  type Food,
  type PlanCheck,
  type PlanWithItems,
  type PortionUnit,
} from '@gymos/contracts';
import { useCheckPlan, useEditPlan, useMe } from '../../api';
import { isAlreadySaved } from '../../api/lost-save';
import { createKeptValues } from '../shell/kept-values';
import {
  canRemove,
  dropOption,
  MOST_CHANGES,
  NO_CHANGES,
  placeAdded,
  planOps,
  refusedPlace,
  withAdded,
  withAmount,
  withoutFood,
  withoutOption,
  withoutRefused,
  withSwap,
  type PlanChanges,
} from './plan-deck-changes';
import { changesFailure, type ChangesFailure, type RefusedFood } from './plan-deck-changes-failure';
import { rebase } from './plan-deck-changes-rebase';
import { planFailedSaves } from './plan-deck-failed-saves';
import { shownPortions } from './plan-deck-shown';

type SavedPlan = Pick<PlanWithItems, 'plan' | 'items'>;

const KEY_LASTS_MS = 3_600_000;

type Waiting = {
  coachId: string | undefined;
  base: SavedPlan;
  list: PlanChanges;
  checked: PlanChanges;
  page: PlanCheck;
  check: 'out' | 'idle' | 'failed';
  key: { id: string; at: number } | null;
  tried: readonly { key: string; list: PlanChanges }[];
  failure: ChangesFailure | null;
  isKept: boolean;
};
const keptChanges = createKeptValues<Waiting>();

type OptionAt = Parameters<typeof withoutOption>[2];
type AddAt = Parameters<typeof withAdded>[1];
type PickedFood = Pick<Food, 'id' | 'name' | 'unit'>;

export const usePlanDeckChanges = ({
  clientId,
  saved,
  reload,
  moved,
}: {
  clientId: string;
  saved: PlanCheck | null;
  reload: () => Promise<SavedPlan | null>;
  moved: () => void;
}) => {
  const saves = planFailedSaves(clientId);
  const checkPlan = useCheckPlan(clientId);
  const savePlan = useEditPlan(clientId, saves.changes);
  const coachId = useMe().data?.userId;
  const [state, setState] = useState<Waiting | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [notTaken, setNotTaken] = useState<RefusedFood | null>(null);
  const latest = useRef<Waiting | null>(null);
  const checking = useRef(false);
  const saving = useRef(false);

  const isOthers = (w: Waiting) =>
    w.coachId !== undefined && coachId !== undefined && w.coachId !== coachId;
  const mine = state === null || isOthers(state) ? null : state;
  const placeOf = (coach: string) => ({
    coachId: coach,
    place: `${saves.changes.place.href}/changes`,
  });

  const put = (next: Waiting | null) => {
    latest.current = next;
    setState(next);
  };
  const keep = (w: Waiting) => {
    if (w.isKept && w.coachId !== undefined) keptChanges.keep(placeOf(w.coachId), w);
  };
  const drop = (w: Waiting) => {
    const at = w.coachId === undefined ? null : placeOf(w.coachId);
    const kept = at === null ? undefined : keptChanges.read(at);
    if (at !== null && kept?.base === w.base) keptChanges.forget(at, kept);
    if (latest.current?.base === w.base) put(null);
  };
  const change = (next: Waiting) => {
    if (planOps(next.list).length === 0) {
      drop(next);
      return;
    }
    put(next);
    keep(next);
  };

  const gone = (w: Waiting) => {
    drop(w);
    moved();
    void reload();
  };

  const findOwnSave = async ({ base, tried }: Waiting) => {
    for (const { key, list } of tried) {
      try {
        const answer = await savePlan.mutateAsync({
          planId: base.plan.id,
          ops: planOps(list),
          shown: shownPortions(base.items),
          idempotencyKey: key,
        });
        return { list, answer };
      } catch (cause) {
        console.error('[plan.find-save] failed', { clientId, planId: base.plan.id, cause });
        if (changesFailure(cause).kind === 'unreached') return 'unreached';
      }
    }
    return 'moved';
  };

  const moveToOwnSave = async (from: Waiting): Promise<SavedPlan | 'unreached' | 'moved'> => {
    const found = await findOwnSave(from);
    if (typeof found === 'string') return found;
    const now = latest.current;
    if (now?.base !== from.base) return now?.base ?? found.answer;
    const { answer } = found;
    const next = rebase({
      list: now.list,
      sent: found.list,
      base: now.base.items,
      answer: answer.items,
    });
    if (next === null) return 'moved';
    const items = now.page.items.map((i) => ({ ...i, id: next.ids.get(i.id) ?? i.id }));
    const moved: Waiting = {
      ...now,
      base: answer,
      list: next.list,
      checked: NO_CHANGES,
      page: { ...now.page, items },
      check: 'out',
      key: null,
      tried: [],
      failure: null,
    };
    if (planOps(next.list).length === 0) drop(now);
    else change(moved);
    return answer;
  };

  const refusedByCheck = async (asked: Waiting, cause: unknown) => {
    console.error('[plan.check] failed', { clientId, planId: asked.base.plan.id, cause });
    const isChanged = changesFailure(cause).kind === 'moved';
    const own = isChanged ? await moveToOwnSave(asked) : null;
    if (own !== null && typeof own !== 'string') return;
    const now = latest.current;
    if (now?.base !== asked.base) return;
    const failure = own === 'unreached' ? { kind: own } : changesFailure(cause);
    if (failure.kind === 'gone') {
      gone(now);
      return;
    }
    if (failure.kind === 'unreached' || failure.kind === 'moved') {
      const isMoved = failure.kind === 'moved';
      change({ ...now, check: 'failed', failure: isMoved ? failure : now.failure });
      return;
    }
    const list =
      failure.kind === 'refused'
        ? withoutRefused(now.list, now.checked, failure.foodId)
        : now.checked;
    if (failure.kind === 'refused') setNotTaken(failure);
    if (list === now.list) change({ ...now, check: 'failed', failure });
    else change({ ...now, list, key: null });
  };

  const check = async () => {
    if (checking.current) return;
    checking.current = true;
    try {
      for (let asked = latest.current; asked?.check === 'out'; asked = latest.current) {
        const { base, list } = asked;
        try {
          const answer = await checkPlan.mutateAsync({
            planId: base.plan.id,
            ops: planOps(list),
            shown: shownPortions(base.items),
          });
          const now = latest.current;
          if (now?.base !== base || now.list !== list) continue;
          const items = placeAdded(answer.items, base.items, list);
          change({ ...now, checked: list, page: { ...answer, items }, check: 'idle' });
        } catch (cause) {
          await refusedByCheck(asked, cause);
        }
      }
    } finally {
      checking.current = false;
    }
  };

  useEffect(() => {
    if (coachId === undefined || latest.current !== null) return;
    const kept = keptChanges.read(placeOf(coachId));
    if (kept === undefined) return;
    put(kept);
    void check();
  }, [coachId, clientId]);

  const current = (): Waiting | null => {
    const now = latest.current;
    if (now !== null && !isOthers(now)) return now;
    return saved === null
      ? null
      : {
          coachId,
          base: saved,
          list: NO_CHANGES,
          checked: NO_CHANGES,
          page: saved,
          check: 'idle',
          key: null,
          tried: [],
          failure: null,
          isKept: false,
        };
  };

  const take = (
    from: (w: Waiting) => PlanChanges,
    drawn?: (w: Waiting) => Pick<Waiting, 'checked' | 'page'>,
  ): boolean => {
    const now = current();
    if (now === null || saving.current || now.failure?.kind === 'moved') return false;
    const list = from(now);
    const size = planOps(list).length;
    if (size > MOST_CHANGES && size > planOps(now.list).length) return false;
    setNotTaken(null);
    change({ ...now, ...drawn?.(now), list, check: 'out', key: null, failure: null });
    void check();
    return true;
  };

  const kcalOf = (w: Waiting, id: string): number | null => {
    const asked = w.list.added.find((a) => a.id === id);
    const answered = w.checked.added.find((a) => a.id === id);
    return asked === undefined || asked.portion !== answered?.portion
      ? null
      : (w.page.items.find((i) => i.id === id)?.macros.kcal ?? null);
  };
  const canSwap = (w: Waiting | null, id: string): boolean =>
    w === null || w.list.added.every((a) => a.id !== id) || kcalOf(w, id) !== null;

  const mayRemove = (id: string): boolean => {
    const now = current();
    return now !== null && canRemove(now.list, now.checked, now.base.items, id);
  };

  const failedSave = (sent: Waiting, cause: unknown, failure: ChangesFailure) => {
    console.error('[plan.save] failed', { clientId, planId: sent.base.plan.id, cause });
    if (failure.kind === 'gone') {
      gone(sent);
      return;
    }
    if (latest.current === null) return;
    const failed = { ...latest.current, failure, isKept: true };
    put(failed);
    keep(failed);
  };

  const send = async (): Promise<SavedPlan | null> => {
    const now = current();
    if (now === null || now.failure?.kind === 'moved') return null;
    const ops = planOps(now.list);
    if (ops.length === 0) return now.base;
    const isKeyGood = now.key !== null && Date.now() - now.key.at < KEY_LASTS_MS;
    const key = isKeyGood && now.key !== null ? now.key : { id: uuid(), at: Date.now() };
    const before = now.tried.filter((t) => t.key !== key.id);
    const tried = [...before, { key: key.id, list: now.list }];
    const sent: Waiting = { ...now, key, tried, failure: null };
    put(sent);
    keep({ ...sent, isKept: true });
    try {
      const answer = await savePlan.mutateAsync({
        planId: sent.base.plan.id,
        ops,
        shown: shownPortions(sent.base.items),
        idempotencyKey: key.id,
      });
      drop(sent);
      return answer;
    } catch (cause) {
      if (isAlreadySaved(cause)) {
        const answer = await reload();
        drop(sent);
        return answer;
      }
      const isChanged = changesFailure(cause).kind === 'moved';
      const own = isChanged ? await moveToOwnSave({ ...sent, tried: before }) : null;
      if (own !== null && typeof own !== 'string') return latest.current === null ? own : send();
      failedSave(sent, cause, own === 'unreached' ? { kind: own } : changesFailure(cause));
      return null;
    }
  };

  const save = async (): Promise<SavedPlan | null> => {
    if (saving.current) return null;
    saving.current = true;
    setIsSaving(true);
    try {
      return await send();
    } finally {
      saving.current = false;
      setIsSaving(false);
    }
  };

  const failure =
    mine?.failure?.kind === 'refused'
      ? { ...mine.failure, at: refusedPlace(mine.list, mine.base.items, mine.failure.foodId) }
      : (mine?.failure ?? null);

  return {
    count: mine === null ? 0 : planOps(mine.list).length,
    list: mine?.list ?? NO_CHANGES,
    checked: mine?.checked ?? NO_CHANGES,
    page: mine?.page ?? null,
    check: mine?.check ?? 'idle',
    failure,
    isKept: mine?.isKept ?? false,
    isSaving,
    notTaken,
    save,
    checkAgain: () => {
      const now = current();
      if (now?.check !== 'failed') return;
      put({ ...now, check: 'out' });
      void check();
    },
    discard: () => {
      if (latest.current !== null && !saving.current) drop(latest.current);
    },
    canSwap: (id: string) => canSwap(mine, id),
    setAmount: (id: string, amount: number, unit: PortionUnit) =>
      take((w) => withAmount(w.list, w.base.items, id, amount, unit)),
    swap: (id: string, food: PickedFood) => {
      const now = current();
      return (
        now !== null && canSwap(now, id) && take((w) => withSwap(w.list, id, food, kcalOf(w, id)))
      );
    },
    add: (at: AddAt, food: PickedFood, amount: number) =>
      take((w) => withAdded(w.list, at, food, amount)),
    canRemove: (id: string) => {
      const from = mine ?? (saved && { list: NO_CHANGES, checked: NO_CHANGES, base: saved });
      return from !== null && canRemove(from.list, from.checked, from.base.items, id);
    },
    removeFood: (id: string) => mayRemove(id) && take((w) => withoutFood(w.list, id)),
    removeOption: (at: OptionAt) =>
      take(
        (w) => withoutOption(w.list, w.base.items, at),
        (w) => ({
          checked: withoutOption(w.checked, w.base.items, at),
          page: dropOption(w.page, at),
        }),
      ),
  };
};

export type PlanDeckChangesModel = ReturnType<typeof usePlanDeckChanges>;
