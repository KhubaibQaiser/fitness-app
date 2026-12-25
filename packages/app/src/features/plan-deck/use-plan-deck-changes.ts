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
import { planFailedSaves } from './plan-deck-failed-saves';
import { shownPortions } from './plan-deck-shown';

type SavedPlan = Pick<PlanWithItems, 'plan' | 'items'>;

const KEY_LASTS_MS = 3_600_000;

type Waiting = {
  coachId: string | undefined;
  base: PlanCheck;
  list: PlanChanges;
  checked: PlanChanges;
  page: PlanCheck;
  check: 'out' | 'idle' | 'failed';
  key: { id: string; at: number } | null;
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

  const refusedByCheck = (asked: Waiting, cause: unknown) => {
    console.error('[plan.check] failed', { clientId, planId: asked.base.plan.id, cause });
    const now = latest.current;
    if (now?.base !== asked.base) return;
    const failure = changesFailure(cause);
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
          refusedByCheck(asked, cause);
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

  const failedSave = (sent: Waiting, cause: unknown) => {
    console.error('[plan.save] failed', { clientId, planId: sent.base.plan.id, cause });
    const failure = changesFailure(cause);
    if (failure.kind === 'gone') {
      gone(sent);
      return;
    }
    const failed = { ...sent, failure, isKept: true };
    keep(failed);
    if (latest.current?.base === sent.base) put({ ...latest.current, failure, isKept: true });
  };

  const save = async (): Promise<SavedPlan | null> => {
    const now = current();
    if (now === null || saving.current || now.failure?.kind === 'moved') return null;
    const ops = planOps(now.list);
    if (ops.length === 0) return now.base;
    const isKeyGood = now.key !== null && Date.now() - now.key.at < KEY_LASTS_MS;
    const key = isKeyGood && now.key !== null ? now.key : { id: uuid(), at: Date.now() };
    const sent: Waiting = { ...now, key, failure: null };
    saving.current = true;
    setIsSaving(true);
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
      if (!isAlreadySaved(cause)) {
        failedSave(sent, cause);
        return null;
      }
      const answer = await reload();
      drop(sent);
      return answer;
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
    removeFood: (id: string) => take((w) => withoutFood(w.list, id)),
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
