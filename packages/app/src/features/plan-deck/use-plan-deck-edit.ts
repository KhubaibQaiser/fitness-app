'use client';

import { useEffect, useRef, useState } from 'react';
import type { Food, PlanOp } from '@gymos/contracts';
import { useEditPlan, useRegenerateMeal } from '../../api';
import { amountText, portionGrams, startAmount, stepped } from './plan-deck-amount';
import { itemSaveFailure, PLAN_MOVED, unanswered, unsureAdd } from './plan-deck-draft';
import { buildFailure } from './plan-deck-options';
import {
  capital,
  thousands,
  type PlanDeckMeal,
  type PlanDeckSheet,
  type PlanDeckSheetRow,
} from './plan-deck-view';

type Save = {
  kind: 'amount' | 'swap' | 'remove';
  error: string | null;
  retry: (() => void) | null;
};
type Target = { planId: string; key: string; edit: NonNullable<PlanDeckSheet['edit']> };
type Picking = { to: Target } & ({ kind: 'add' } | { kind: 'swap'; row: PlanDeckSheetRow });
type Renew = { optionKey: string; error: string | null };
type Adding = {
  known: ReadonlySet<string> | null;
  name: string;
  amount: string;
  saved: boolean;
  error: string | null;
  retry: (() => void) | null;
};
type Told = { optionKey: string; text: string };

const RANGE = {
  in: 'in range',
  off: 'out of range',
  allergy: 'out of range',
  none: 'not checked against its range',
} as const;

const without = <T>(all: Readonly<Record<string, T>>, id: string): Record<string, T> =>
  Object.fromEntries(Object.entries(all).filter(([key]) => key !== id));

export const usePlanDeckEdit = ({
  clientId,
  planId,
  optionKey,
  sheet,
  meal,
  checking,
  stale,
  say,
  reload,
  reopen,
  edited,
  added,
}: {
  clientId: string;
  planId: string | null;
  optionKey: string | null;
  sheet: PlanDeckSheet | null;
  meal: Pick<PlanDeckMeal, 'name' | 'aimKcal'> | null;
  checking: boolean;
  stale: boolean;
  say: (text: string) => void;
  reload: () => void;
  reopen: (optionKey: string) => void;
  edited: () => void;
  added: (optionKey: string) => void;
}) => {
  const patch = useEditPlan(clientId);
  const regenerate = useRegenerateMeal(clientId);
  const [renew, setRenew] = useState<Renew | null>(null);
  const [amounts, setAmounts] = useState<Readonly<Record<string, number>>>({});
  const [saves, setSaves] = useState<Readonly<Record<string, Save>>>({});
  const [adds, setAdds] = useState<Readonly<Record<string, Adding>>>({});
  const [pick, setPick] = useState<Picking | null>(null);
  const [notice, setNotice] = useState('');
  const [told, setTold] = useState<Told | null>(null);
  const [bump, setBump] = useState<{ optionKey: string; n: number } | null>(null);
  const wanted = useRef(new Map<string, number>());
  const stepping = useRef(new Set<string>());
  const reshaping = useRef(false);
  const refocus = useRef<string | null>(null);

  useEffect(() => {
    if (told === null || checking) return;
    setTold(null);
    say(
      sheet === null || told.optionKey !== optionKey
        ? told.text
        : `${told.text} Option total ${thousands.format(sheet.total.kcal)} kilocalories, ${RANGE[sheet.total.tone]}.`,
    );
  }, [told, checking, sheet, optionKey]);

  useEffect(() => {
    if (!checking && Object.values(adds).some((a) => a.saved))
      setAdds((all) => Object.fromEntries(Object.entries(all).filter(([, a]) => !a.saved)));
  }, [adds, checking]);

  const own = optionKey === null ? undefined : adds[optionKey];
  const arrived =
    own?.known != null &&
    (sheet?.rows.some((r) => r.name === own.name && own.known?.has(r.id) === false) ?? false);
  useEffect(() => {
    if (arrived && optionKey !== null) setAdds((a) => without(a, optionKey));
  }, [arrived, optionKey]);

  const target: Target | null =
    planId === null || optionKey === null || !sheet?.edit
      ? null
      : { planId, key: optionKey, edit: sheet.edit };

  const settle = (id: string, kind: Save['kind']) => {
    wanted.current.delete(id);
    setAmounts((a) => without(a, id));
    setSaves((s) => (s[id]?.kind === kind ? without(s, id) : s));
  };

  const refused = (operation: string, cause: unknown, { planId, key }: Target) => {
    console.error(`[plan.${operation}] failed`, { clientId, planId, cause });
    const failure = itemSaveFailure(cause);
    reopen(key);
    if (failure.kind === 'failed') return failure;
    wanted.current.clear();
    setAmounts({});
    setSaves({});
    setAdds({});
    setRenew(null);
    setPick(null);
    setNotice(PLAN_MOVED);
    reload();
    return null;
  };

  const saveAmount = async (row: PlanDeckSheetRow, to: Target) => {
    if (stepping.current.has(row.id)) return;
    edited();
    stepping.current.add(row.id);
    setNotice('');
    setSaves((s) => ({ ...s, [row.id]: { kind: 'amount', error: null, retry: null } }));
    let saved: number | undefined;
    try {
      let next = wanted.current.get(row.id);
      while (next !== undefined && next !== saved) {
        await patch.mutateAsync({
          planId: to.planId,
          ops: [{ op: 'set-portion', itemId: row.id, portionGrams: portionGrams(next, row.unit) }],
        });
        saved = next;
        next = wanted.current.get(row.id);
      }
      if (next === undefined) return;
      settle(row.id, 'amount');
      setTold({ optionKey: to.key, text: `${row.name} ${amountText(row.name, next, row.unit)}.` });
    } catch (cause) {
      const dropped = !wanted.current.has(row.id);
      const failure = refused('amount', cause, to);
      if (failure !== null && !dropped)
        setSaves((s) => ({
          ...s,
          [row.id]: {
            kind: 'amount',
            error: failure.line,
            retry: failure.retry ? () => void saveAmount(row, to) : null,
          },
        }));
    } finally {
      stepping.current.delete(row.id);
    }
  };

  const reshape = async (
    row: PlanDeckSheetRow,
    to: Target,
    kind: 'swap' | 'remove',
    op: PlanOp,
    done: () => void,
  ) => {
    if (reshaping.current) return;
    reshaping.current = true;
    edited();
    setNotice('');
    setSaves((s) => ({ ...s, [row.id]: { kind, error: null, retry: null } }));
    try {
      await patch.mutateAsync({ planId: to.planId, ops: [op] });
      settle(row.id, kind);
      done();
    } catch (cause) {
      const failure = refused(kind, cause, to);
      if (failure !== null)
        setSaves((s) => ({
          ...s,
          [row.id]: {
            kind,
            error: failure.line,
            retry: failure.retry ? () => void reshape(row, to, kind, op, done) : null,
          },
        }));
    } finally {
      reshaping.current = false;
    }
  };

  const add = async (food: Food, to: Target, known: ReadonlySet<string>) => {
    if (reshaping.current) return;
    reshaping.current = true;
    const name = capital(food.name);
    const start = startAmount(food.unit);
    const amount = amountText(name, start, food.unit);
    edited();
    const row = { known: null, saved: false, name, amount, error: null, retry: null };
    const show = (next: Adding) => setAdds((a) => ({ ...a, [to.key]: next }));
    setNotice('');
    show(row);
    try {
      await patch.mutateAsync({
        planId: to.planId,
        ops: [
          {
            op: 'add',
            day: to.edit.option,
            mealIndex: to.edit.mealIndex,
            mealSlot: to.edit.mealSlot,
            foodId: food.id,
            portionGrams: portionGrams(start, food.unit),
          },
        ],
      });
      show({ ...row, saved: true });
      added(to.key);
      say(`${name}, ${amount}, added to option ${to.edit.letter}. Saved.`);
    } catch (cause) {
      const failure = refused('add', cause, to);
      if (failure === null) return;
      if (unanswered(cause)) {
        show({ ...row, known, error: unsureAdd(cause) });
        reload();
        return;
      }
      show({
        ...row,
        error: failure.line,
        retry: failure.retry ? () => void add(food, to, known) : null,
      });
    } finally {
      reshaping.current = false;
    }
  };

  const newMeal = async (to: Target) => {
    if (reshaping.current || meal === null) return;
    reshaping.current = true;
    edited();
    setNotice('');
    setRenew({ optionKey: to.key, error: null });
    try {
      await regenerate.mutateAsync({
        planId: to.planId,
        day: to.edit.option,
        mealIndex: to.edit.mealIndex,
      });
      setRenew(null);
      setBump((b) => ({ optionKey: to.key, n: (b?.n ?? 0) + 1 }));
      setTold({ optionKey: to.key, text: `New meal for option ${to.edit.letter}.` });
    } catch (cause) {
      if (refused('regenerate-meal', cause, to) === null) return;
      const failure = buildFailure(cause, meal, {
        no: 'Nothing was changed.',
        unsure: 'the meal may have changed. Check it before you try again.',
      });
      if (failure.kind === 'moved') return;
      setRenew({ optionKey: to.key, error: failure.line });
      if (failure.lost) reload();
    } finally {
      reshaping.current = false;
    }
  };

  const reshapingNow =
    (renew !== null && renew.error === null) ||
    Object.values(adds).some((a) => !a.saved && a.error === null) ||
    Object.values(saves).some((s) => s.kind !== 'amount' && s.error === null);

  return {
    pick,
    bump,
    refocus,
    reshaping: reshapingNow,
    unsavedFoods: Object.values(adds).filter((a) => a.error !== null).length,
    unsaved: Object.entries(saves).flatMap(([id, s]) => (s.error === null ? [] : [id])),
    checking,
    notice,
    notify: setNotice,
    adding:
      own === undefined || arrived || (own.saved && (sheet?.rows.length ?? 0) > 0) ? null : own,
    renew: renew !== null && renew.optionKey === optionKey ? renew : null,
    newMeal: () => {
      if (target !== null && !reshapingNow) void newMeal(target);
    },
    bumpAt: (key: string) => setBump((b) => ({ optionKey: key, n: (b?.n ?? 0) + 1 })),
    failedIn: (meal: PlanDeckMeal): string | null => {
      const all = meal.add === null ? meal.options : [...meal.options, meal.add];
      for (const o of all) {
        const line =
          o.sheet.rows.map((r) => saves[r.id]?.error).find((e) => typeof e === 'string') ??
          (renew?.optionKey === o.key ? renew.error : null) ??
          adds[o.key]?.error;
        if (typeof line === 'string') return all.length < 2 ? line : `Option ${o.letter}. ${line}`;
      }
      return null;
    },
    amountOf: (row: PlanDeckSheetRow) => amounts[row.id] ?? row.amount,
    saveOf: (row: PlanDeckSheetRow) => saves[row.id] ?? null,
    step: (row: PlanDeckSheetRow, direction: 1 | -1) => {
      const next = stepped(wanted.current.get(row.id) ?? row.amount, row.unit, direction);
      const save = saves[row.id];
      if (next === null || target === null) return;
      if (save !== undefined && save.kind !== 'amount' && save.error === null) return;
      wanted.current.set(row.id, next);
      setAmounts((a) => ({ ...a, [row.id]: next }));
      void saveAmount(row, target);
    },
    remove: (row: PlanDeckSheetRow) => {
      if (target === null || sheet === null || sheet.rows.length < 2 || reshapingNow) return;
      wanted.current.delete(row.id);
      setAmounts((a) => without(a, row.id));
      void reshape(row, target, 'remove', { op: 'remove', itemId: row.id }, () => {
        refocus.current = 'done';
        setTold({ optionKey: target.key, text: `${row.name} removed.` });
      });
    },
    startAdd: () => {
      if (!reshapingNow && target !== null) setPick({ kind: 'add', to: target });
    },
    startSwap: (row: PlanDeckSheetRow) => {
      if (!reshapingNow && target !== null) setPick({ kind: 'swap', row, to: target });
    },
    leavePick: () => {
      if (pick === null) return;
      refocus.current = pick.kind === 'add' ? 'add' : `swap-${pick.row.id}`;
      setPick(null);
    },
    choose: (food: Food) => {
      if (pick === null) {
        if (target === null) return;
        if (stale) setNotice(PLAN_MOVED);
        else void add(food, target, new Set(sheet?.rows.map((r) => r.id)));
        return;
      }
      const { to } = pick;
      setPick(null);
      if (to.planId !== planId) {
        setNotice(PLAN_MOVED);
        return;
      }
      if (pick.kind === 'add') {
        refocus.current = 'add';
        void add(food, to, new Set(sheet?.rows.map((r) => r.id)));
        return;
      }
      const { row } = pick;
      refocus.current = `swap-${row.id}`;
      void reshape(row, to, 'swap', { op: 'swap', itemId: row.id, foodId: food.id }, () => {
        say('Food swapped.');
        setBump((b) => ({ optionKey: to.key, n: (b?.n ?? 0) + 1 }));
      });
    },
    closed: () => {
      setPick(null);
      setNotice('');
      setRenew((r) => (r?.optionKey === optionKey && r.error !== null ? null : r));
      if (optionKey !== null)
        setAdds((a) => (typeof a[optionKey]?.error === 'string' ? without(a, optionKey) : a));
    },
  };
};

export type PlanDeckEditModel = ReturnType<typeof usePlanDeckEdit>;
