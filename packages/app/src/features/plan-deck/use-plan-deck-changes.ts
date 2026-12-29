'use client';

import { useEffect, useRef, useState } from 'react';
import {
  uuid,
  type Food,
  type PlanCheck,
  type PlanItem,
  type PlanWithItems,
  type PortionUnit,
} from '@gymos/contracts';
import { useCheckPlan, useEditPlan, useMe } from '../../api';
import { isAlreadySaved } from '../../api/lost-save';
import { createKeptValues, keptSession, type KeptPlace } from '../shell/kept-values';
import {
  canRemove,
  dropOption,
  MOST_CHANGES,
  NO_CHANGES,
  placeAdded,
  planOps,
  refusedPlace,
  sameFoods,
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

type Tried = { key: string; list: PlanChanges; foods: readonly PlanItem[] | null };
type Waiting = {
  coachId: string | undefined;
  base: SavedPlan;
  list: PlanChanges;
  checked: PlanChanges;
  page: PlanCheck;
  check: 'out' | 'idle' | 'failed';
  key: { id: string; at: number } | null;
  tried: readonly Tried[];
  failure: ChangesFailure | null;
  isKept: boolean;
  session: object;
};
const keptChanges = createKeptValues<Waiting>();
const runningSaves = createKeptValues<Promise<unknown>>();

const isOwnSave = (
  { items }: SavedPlan,
  { base }: Pick<Waiting, 'base'>,
  { list, foods }: Tried,
): boolean => {
  const placed = placeAdded(items, base.items, list);
  return foods !== null && placed !== null && sameFoods(placed, foods);
};

const isEmpty = (w: Waiting): boolean => planOps(w.list).length === 0;
const isOver = (w: Waiting): boolean => w.session !== keptSession();

type OptionAt = Parameters<typeof withoutOption>[2];
type AddAt = Parameters<typeof withAdded>[1];
type PickedFood = Pick<Food, 'id' | 'name' | 'unit'>;

export const usePlanDeckChanges = ({
  clientId,
  saved,
  readAt,
  reload,
  moved,
  savedAfterAll,
}: {
  clientId: string;
  saved: PlanCheck | null;
  readAt: number;
  reload: () => Promise<SavedPlan | null>;
  moved: () => void;
  savedAfterAll: () => void;
}) => {
  const saves = planFailedSaves(clientId);
  const checkPlan = useCheckPlan(clientId);
  const savePlan = useEditPlan(clientId, saves.changes);
  const coachId = useMe().data?.userId;
  const [state, setState] = useState<Waiting | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isReading, setIsReading] = useState(false);
  const [notTaken, setNotTaken] = useState<RefusedFood | null>(null);
  const latest = useRef<Waiting | null>(null);
  const checking = useRef(false);
  const saving = useRef<Promise<unknown> | null>(null);
  const finding = useRef<Promise<unknown> | null>(null);
  const unreadSince = useRef(readAt);
  const isHere = useRef(false);
  const isShown = () => isHere.current;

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
    if (w.isKept && w.coachId !== undefined && !isOver(w)) keptChanges.keep(placeOf(w.coachId), w);
  };
  const drop = (w: Waiting) => {
    const at = w.coachId === undefined ? null : placeOf(w.coachId);
    const kept = at === null ? undefined : keptChanges.read(at);
    if (at !== null && kept?.base === w.base) keptChanges.forget(at, kept);
    if (latest.current?.base === w.base) put(null);
  };
  const during = async <T>(run: Promise<T>): Promise<T> => {
    saving.current = run;
    try {
      return await run;
    } finally {
      saving.current = null;
    }
  };
  const takeRead = (w: Waiting, plan: SavedPlan) => {
    drop(w);
    if (sameFoods(plan.items, w.base.items)) return;
    if (w.tried.some((t) => isOwnSave(plan, w, t))) savedAfterAll();
    else moved();
  };
  const readAgain = async (w: Waiting): Promise<SavedPlan | null> => {
    const given: Waiting = {
      ...w,
      list: NO_CHANGES,
      checked: NO_CHANGES,
      page: saved ?? w.page,
      check: 'idle',
      key: null,
      failure: null,
    };
    put(given);
    keep(given);
    unreadSince.current = readAt;
    setIsReading(true);
    const read = async () => {
      await finding.current;
      return reload();
    };
    try {
      const plan = await during(read());
      if (isOver(given)) return null;
      const now = latest.current?.base === given.base ? latest.current : given;
      if (plan === null || !isShown()) {
        const unread: Waiting = { ...now, failure: { kind: 'unreached' } };
        put(unread);
        if (isShown()) keep(unread);
        return null;
      }
      takeRead(now, plan);
      return plan;
    } finally {
      setIsReading(false);
    }
  };
  const giveUp = (w: Waiting) => {
    if (w.tried.length > 0 || w.failure?.kind === 'moved') void readAgain(w);
    else drop(w);
  };
  const change = (next: Waiting) => {
    if (isEmpty(next)) {
      giveUp(next);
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

  const findOwnSave = async ({ base, tried }: Waiting, isWanted: () => boolean) => {
    for (const one of tried) {
      if (!isWanted()) return 'stopped';
      const { key, list } = one;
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
        if (isAlreadySaved(cause)) {
          const answer = await reload();
          if (answer === null) return 'unreached';
          return isOwnSave(answer, { base }, one) ? { list, answer } : 'moved';
        }
        if (changesFailure(cause).kind === 'unreached') return 'unreached';
      }
    }
    return 'moved';
  };

  const moveToOwnSave = async (
    from: Waiting,
    isWanted: () => boolean,
  ): Promise<SavedPlan | 'unreached' | 'moved' | 'stopped'> => {
    const found = await findOwnSave(from, isWanted);
    if (!isWanted()) return 'stopped';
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
    if (isEmpty(moved)) drop(now);
    else change(moved);
    return answer;
  };

  const searched = async <T>(search: Promise<T>): Promise<T> => {
    finding.current = search;
    try {
      return await search;
    } finally {
      finding.current = null;
    }
  };

  const refusedByCheck = async (asked: Waiting, cause: unknown) => {
    console.error('[plan.check] failed', { clientId, planId: asked.base.plan.id, cause });
    if (saving.current !== null) await saving.current;
    const before = latest.current;
    if (before?.base !== asked.base || before.check !== 'out' || isOver(before)) return;
    const answered = changesFailure(cause);
    const isGivenUp = () => latest.current !== null && isEmpty(latest.current);
    const isWanted = () => isShown() && !isOver(before) && !isGivenUp();
    const own = answered.kind === 'moved' ? await searched(moveToOwnSave(before, isWanted)) : null;
    if (own === 'stopped' || (own !== null && typeof own !== 'string')) return;
    const now = latest.current;
    if (now?.base !== asked.base) return;
    const failure = own === 'unreached' ? { kind: own } : answered;
    if (failure.kind === 'gone') {
      gone(now);
      return;
    }
    if (failure.kind === 'moved') {
      change({ ...now, check: 'failed', failure, tried: [] });
      return;
    }
    if (failure.kind === 'refused') {
      const list = withoutRefused(now.list, now.checked, now.base.items, failure.foodId);
      if (list !== now.list) {
        setNotTaken(failure);
        change({ ...now, list, key: null });
        return;
      }
    }
    if (own === null && now.list !== asked.list) return;
    const shownFailure = failure.kind === 'unreached' ? null : failure;
    change({
      ...now,
      check: 'failed',
      failure: failure.kind === 'refused' ? failure : (now.failure ?? shownFailure),
    });
  };

  const check = async () => {
    if (checking.current) return;
    checking.current = true;
    try {
      for (
        let asked = latest.current;
        asked?.check === 'out' && isShown() && !isOver(asked);
        asked = latest.current
      ) {
        const { base, list } = asked;
        try {
          const answer = await checkPlan.mutateAsync({
            planId: base.plan.id,
            ops: planOps(list),
            shown: shownPortions(base.items),
          });
          const now = latest.current;
          if (!isShown() || now?.base !== base || isOver(now)) continue;
          const items = placeAdded(answer.items, base.items, list);
          if (items === null) throw new Error('the check answered another list');
          const tried = now.tried.map((t) => (t.list === list ? { ...t, foods: items } : t));
          const page = { ...answer, items };
          const next: Waiting =
            now.list === list
              ? { ...now, tried, checked: list, page, check: 'idle' }
              : { ...now, tried };
          put(next);
          keep(next);
        } catch (cause) {
          if (isShown()) await refusedByCheck(asked, cause);
        }
      }
    } finally {
      checking.current = false;
    }
  };

  const follow = async (at: KeptPlace, run: Promise<unknown>) => {
    setIsSaving(true);
    try {
      await during(run);
    } finally {
      put(keptChanges.read(at) ?? null);
      setIsSaving(false);
    }
    void check();
  };

  useEffect(() => {
    isHere.current = true;
    if (coachId !== undefined && latest.current === null) {
      const at = placeOf(coachId);
      const run = runningSaves.read(at);
      put(keptChanges.read(at) ?? null);
      if (run !== undefined && saving.current === null) void follow(at, run);
    }
    const w = latest.current;
    if (w !== null && isEmpty(w) && saving.current === null) void readAgain(w);
    void check();
    return () => {
      isHere.current = false;
    };
  }, [coachId, clientId]);

  const savedItems = saved?.items;
  useEffect(() => {
    const w = latest.current;
    if (w === null || saved === null || saving.current !== null || isOver(w)) return;
    const isNewer = readAt > unreadSince.current || !sameFoods(saved.items, w.base.items);
    if (isEmpty(w) && w.failure !== null && isNewer) takeRead(w, saved);
  }, [readAt, savedItems, isReading]);

  const current = (): Waiting | null => {
    const now = latest.current;
    if (now !== null && !isOthers(now) && !isOver(now)) return now;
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
          session: keptSession(),
        };
  };

  const take = (
    from: (w: Waiting) => PlanChanges,
    drawn?: (w: Waiting) => Pick<Waiting, 'checked' | 'page'>,
  ): boolean => {
    const now = current();
    if (now === null || saving.current !== null || now.failure?.kind === 'moved') return false;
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
    const now = latest.current;
    const isMoved = failure.kind === 'moved';
    const isRefused = failure.kind !== 'unreached';
    const failed: Waiting = {
      ...now,
      failure,
      isKept: true,
      check: isMoved ? 'failed' : now.check,
      key: isRefused ? null : now.key,
      tried: isRefused ? now.tried.filter((t) => !isMoved && t.key !== now.key?.id) : now.tried,
    };
    put(failed);
    keep(failed);
    void check();
  };

  const send = async (): Promise<SavedPlan | null> => {
    const now = current();
    if (now === null || now.failure?.kind === 'moved') return null;
    const ops = planOps(now.list);
    if (ops.length === 0) return now.base;
    const isKeyGood = now.key !== null && Date.now() - now.key.at < KEY_LASTS_MS;
    const key = isKeyGood && now.key !== null ? now.key : { id: uuid(), at: Date.now() };
    const before = now.tried.filter((t) => t.key !== key.id);
    const foods = now.checked === now.list ? now.page.items : null;
    const tried = [...before, { key: key.id, list: now.list, foods }];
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
      const isWanted = () => !isOver(sent);
      if (!isWanted()) {
        console.error('[plan.save] failed after the session ended', { clientId, cause });
        return null;
      }
      if (isAlreadySaved(cause)) {
        const answer = await reload();
        if (!isWanted()) return null;
        if (answer === null) failedSave(sent, cause, { kind: 'unreached' });
        else drop(sent);
        return answer;
      }
      const isChanged = changesFailure(cause).kind === 'moved';
      const own = isChanged ? await moveToOwnSave({ ...sent, tried: before }, isWanted) : null;
      if (own === 'stopped') return null;
      if (own !== null && typeof own !== 'string') return latest.current === null ? own : send();
      failedSave(sent, cause, own === 'unreached' ? { kind: own } : changesFailure(cause));
      return null;
    }
  };

  const save = async (): Promise<SavedPlan | null> => {
    if (saving.current !== null) return null;
    const now = current();
    if (now !== null && now === latest.current && isEmpty(now)) return readAgain(now);
    const at = coachId === undefined ? null : placeOf(coachId);
    const run = send();
    setIsSaving(true);
    if (at !== null) runningSaves.keep(at, run);
    try {
      return await during(run);
    } finally {
      if (at !== null) runningSaves.forget(at, run);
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
    page: mine === null || isEmpty(mine) ? null : mine.page,
    check: mine?.check ?? 'idle',
    failure,
    isKept: mine?.isKept ?? false,
    isSaving,
    isReading,
    notTaken,
    save,
    checkAgain: () => {
      const now = current();
      if (now?.check !== 'failed') return;
      put({ ...now, check: 'out' });
      void check();
    },
    discard: () => {
      if (latest.current !== null && saving.current === null) giveUp(latest.current);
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
