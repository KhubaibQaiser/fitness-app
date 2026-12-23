'use client';

import { useEffect, useRef, useState } from 'react';
import type { Food, PlanOp } from '@gymos/contracts';
import { usePatchPlan, useRegenerateMeal } from '../../api';
import { startGrams, stepped } from './plan-deck-amount';
import { itemSaveFailure, PLAN_MOVED } from './plan-deck-draft';
import { buildFailure } from './plan-deck-options';
import {
  capital,
  grams,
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
type Picking = { kind: 'add' } | { kind: 'swap'; row: PlanDeckSheetRow };
type Renew = { optionKey: string; error: string | null };
type Adding = {
  optionKey: string;
  name: string;
  grams: number;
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
  say: (text: string) => void;
  reload: () => void;
  reopen: (optionKey: string) => void;
  edited: () => void;
  added: (optionKey: string) => void;
}) => {
  const patch = usePatchPlan(planId ?? '', clientId);
  const regenerate = useRegenerateMeal(planId ?? '', clientId);
  const [renew, setRenew] = useState<Renew | null>(null);
  const [amounts, setAmounts] = useState<Readonly<Record<string, number>>>({});
  const [saves, setSaves] = useState<Readonly<Record<string, Save>>>({});
  const [adding, setAdding] = useState<Adding | null>(null);
  const [pick, setPick] = useState<Picking | null>(null);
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
    if (adding !== null && adding.saved && !checking) setAdding(null);
  }, [adding, checking]);

  const settle = (id: string, kind: Save['kind']) => {
    wanted.current.delete(id);
    setAmounts((a) => without(a, id));
    setSaves((s) => (s[id]?.kind === kind ? without(s, id) : s));
  };

  const refused = (operation: string, cause: unknown, key: string) => {
    console.error(`[plan.${operation}] failed`, { clientId, planId, cause });
    const failure = itemSaveFailure(cause);
    if (failure.kind === 'failed') {
      reopen(key);
      return failure;
    }
    wanted.current.clear();
    setAmounts({});
    setSaves({});
    setAdding(null);
    setRenew(null);
    setPick(null);
    reload();
    say(PLAN_MOVED);
    return null;
  };

  const saveAmount = async (row: PlanDeckSheetRow, key: string) => {
    if (stepping.current.has(row.id)) return;
    edited();
    stepping.current.add(row.id);
    setSaves((s) => ({ ...s, [row.id]: { kind: 'amount', error: null, retry: null } }));
    let saved: number | undefined;
    try {
      for (
        let next = wanted.current.get(row.id);
        next !== undefined && next !== saved;
        next = wanted.current.get(row.id)
      ) {
        await patch.mutateAsync([{ op: 'set-portion', itemId: row.id, portionGrams: next }]);
        saved = next;
      }
      settle(row.id, 'amount');
      if (saved !== undefined) setTold({ optionKey: key, text: `${row.name} ${grams(saved)}.` });
    } catch (cause) {
      const failure = refused('amount', cause, key);
      if (failure !== null)
        setSaves((s) => ({
          ...s,
          [row.id]: {
            kind: 'amount',
            error: failure.line,
            retry: failure.retry ? () => void saveAmount(row, key) : null,
          },
        }));
    } finally {
      stepping.current.delete(row.id);
    }
  };

  const reshape = async (
    row: PlanDeckSheetRow,
    key: string,
    kind: 'swap' | 'remove',
    op: PlanOp,
    done: () => void,
  ) => {
    if (reshaping.current) return;
    reshaping.current = true;
    edited();
    setSaves((s) => ({ ...s, [row.id]: { kind, error: null, retry: null } }));
    try {
      await patch.mutateAsync([op]);
      settle(row.id, kind);
      done();
    } catch (cause) {
      const failure = refused(kind, cause, key);
      if (failure !== null)
        setSaves((s) => ({
          ...s,
          [row.id]: {
            kind,
            error: failure.line,
            retry: failure.retry ? () => void reshape(row, key, kind, op, done) : null,
          },
        }));
    } finally {
      reshaping.current = false;
    }
  };

  const add = async (food: Food, to: { key: string; edit: NonNullable<PlanDeckSheet['edit']> }) => {
    if (reshaping.current) return;
    reshaping.current = true;
    edited();
    const name = capital(food.name);
    const amount = startGrams(food);
    const row = { optionKey: to.key, name, grams: amount, saved: false };
    setAdding({ ...row, error: null, retry: null });
    try {
      await patch.mutateAsync([
        {
          op: 'add',
          day: to.edit.option,
          mealIndex: to.edit.mealIndex,
          mealSlot: to.edit.mealSlot,
          foodId: food.id,
          portionGrams: amount,
        },
      ]);
      setAdding({ ...row, saved: true, error: null, retry: null });
      added(to.key);
      say(`${name}, ${grams(amount)}, added to option ${to.edit.letter}. Saved.`);
    } catch (cause) {
      const failure = refused('add', cause, to.key);
      if (failure !== null)
        setAdding({
          ...row,
          error: failure.line,
          retry: failure.retry ? () => void add(food, to) : null,
        });
    } finally {
      reshaping.current = false;
    }
  };

  const newMeal = async (key: string, option: NonNullable<PlanDeckSheet['edit']>) => {
    if (reshaping.current || meal === null) return;
    reshaping.current = true;
    edited();
    setRenew({ optionKey: key, error: null });
    try {
      await regenerate.mutateAsync({ day: option.option, mealIndex: option.mealIndex });
      setRenew(null);
      setBump((b) => ({ optionKey: key, n: (b?.n ?? 0) + 1 }));
      setTold({ optionKey: key, text: `New meal for option ${option.letter}.` });
    } catch (cause) {
      console.error('[plan.regenerate-meal] failed', { clientId, planId, cause });
      const failure = buildFailure(cause, meal, 'Nothing was changed.');
      if (failure.kind === 'moved') {
        setRenew(null);
        reload();
        say(PLAN_MOVED);
      } else {
        setRenew({ optionKey: key, error: failure.line });
        reopen(key);
      }
    } finally {
      reshaping.current = false;
    }
  };

  const reshapingNow =
    (renew !== null && renew.error === null) ||
    (adding !== null && !adding.saved && adding.error === null) ||
    Object.values(saves).some((s) => s.kind !== 'amount' && s.error === null);

  return {
    pick,
    bump,
    refocus,
    reshaping: reshapingNow,
    unsaved: Object.entries(saves).flatMap(([id, s]) => (s.error === null ? [] : [id])),
    adding:
      adding !== null &&
      adding.optionKey === optionKey &&
      !(adding.saved && (sheet?.rows.length ?? 0) > 0)
        ? adding
        : null,
    renew: renew !== null && renew.optionKey === optionKey ? renew : null,
    newMeal: () => {
      const option = sheet?.edit ?? null;
      if (optionKey !== null && option !== null && !reshapingNow) void newMeal(optionKey, option);
    },
    bumpAt: (key: string) => setBump((b) => ({ optionKey: key, n: (b?.n ?? 0) + 1 })),
    amountOf: (row: PlanDeckSheetRow) => amounts[row.id] ?? row.grams,
    saveOf: (row: PlanDeckSheetRow) => saves[row.id] ?? null,
    step: (row: PlanDeckSheetRow, direction: 1 | -1) => {
      const next = stepped(wanted.current.get(row.id) ?? row.grams, direction);
      const save = saves[row.id];
      if (next === null || optionKey === null) return;
      if (save !== undefined && save.kind !== 'amount' && save.error === null) return;
      wanted.current.set(row.id, next);
      setAmounts((a) => ({ ...a, [row.id]: next }));
      void saveAmount(row, optionKey);
    },
    remove: (row: PlanDeckSheetRow) => {
      if (optionKey === null || sheet === null || sheet.rows.length < 2) return;
      void reshape(row, optionKey, 'remove', { op: 'remove', itemId: row.id }, () => {
        refocus.current = 'done';
        setTold({ optionKey, text: `${row.name} removed.` });
      });
    },
    startAdd: () => {
      if (!reshapingNow) setPick({ kind: 'add' });
    },
    startSwap: (row: PlanDeckSheetRow) => {
      if (!reshapingNow) setPick({ kind: 'swap', row });
    },
    leavePick: () => {
      if (pick === null) return;
      refocus.current = pick.kind === 'add' ? 'add' : `swap-${pick.row.id}`;
      setPick(null);
    },
    choose: (food: Food) => {
      const to = sheet?.edit ?? null;
      if (optionKey === null || to === null) return;
      if (pick === null) {
        void add(food, { key: optionKey, edit: to });
        return;
      }
      setPick(null);
      if (pick.kind === 'add') {
        refocus.current = 'add';
        void add(food, { key: optionKey, edit: to });
        return;
      }
      const { row } = pick;
      refocus.current = `swap-${row.id}`;
      void reshape(row, optionKey, 'swap', { op: 'swap', itemId: row.id, foodId: food.id }, () => {
        say('Food swapped.');
        setBump((b) => ({ optionKey, n: (b?.n ?? 0) + 1 }));
      });
    },
    closed: () => {
      setPick(null);
      setAdding((a) => (a !== null && a.error !== null ? null : a));
      setRenew((r) => (r !== null && r.error !== null ? null : r));
    },
  };
};

export type PlanDeckEditModel = ReturnType<typeof usePlanDeckEdit>;
