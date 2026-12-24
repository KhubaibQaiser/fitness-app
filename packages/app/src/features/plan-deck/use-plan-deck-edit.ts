'use client';

import { useEffect, useRef, useState } from 'react';
import type { Food, PlanOp } from '@gymos/contracts';
import { useEditPlan } from '../../api';
import { startGrams, stepped } from './plan-deck-amount';
import { itemSaveFailure, PLAN_MOVED, unanswered, unsureAdd } from './plan-deck-draft';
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
type Target = { planId: string; key: string; edit: NonNullable<PlanDeckSheet['edit']> };
type Picking = { to: Target } & ({ kind: 'add' } | { kind: 'swap'; row: PlanDeckSheetRow });
type Adding = {
  known: ReadonlySet<string> | null;
  name: string;
  grams: number;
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
  checking,
  say,
  reload,
  reopen,
}: {
  clientId: string;
  planId: string | null;
  optionKey: string | null;
  sheet: PlanDeckSheet | null;
  checking: boolean;
  say: (text: string) => void;
  reload: () => void;
  reopen: (optionKey: string) => void;
}) => {
  const patch = useEditPlan(clientId);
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
    setPick(null);
    setNotice(PLAN_MOVED);
    reload();
    return null;
  };

  const again = (focus: string, run: () => void) => () => {
    refocus.current = focus;
    run();
  };

  const saveAmount = async (row: PlanDeckSheetRow, to: Target) => {
    if (stepping.current.has(row.id)) return;
    stepping.current.add(row.id);
    setNotice('');
    setSaves((s) => ({ ...s, [row.id]: { kind: 'amount', error: null, retry: null } }));
    let saved: number | undefined;
    try {
      let next = wanted.current.get(row.id);
      while (next !== undefined && next !== saved) {
        await patch.mutateAsync({
          planId: to.planId,
          ops: [{ op: 'set-portion', itemId: row.id, portionGrams: next }],
        });
        saved = next;
        next = wanted.current.get(row.id);
      }
      if (next === undefined) return;
      settle(row.id, 'amount');
      setTold({ optionKey: to.key, text: `${row.name} ${grams(next)}.` });
    } catch (cause) {
      const dropped = !wanted.current.has(row.id);
      const failure = refused('amount', cause, to);
      if (failure !== null && !dropped)
        setSaves((s) => ({
          ...s,
          [row.id]: {
            kind: 'amount',
            error: failure.line,
            retry: failure.retry ? again(`swap-${row.id}`, () => void saveAmount(row, to)) : null,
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
            retry: failure.retry
              ? again(`swap-${row.id}`, () => void reshape(row, to, kind, op, done))
              : null,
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
    const amount = startGrams(food);
    const row = { known: null, name, grams: amount, error: null, retry: null };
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
            portionGrams: amount,
          },
        ],
      });
      setAdds((a) => without(a, to.key));
      say(`${name}, ${grams(amount)}, added to option ${to.edit.letter}. Saved.`);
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
        retry: failure.retry ? again('done', () => void add(food, to, known)) : null,
      });
    } finally {
      reshaping.current = false;
    }
  };

  const reshapingNow =
    Object.values(adds).some((a) => a.error === null) ||
    Object.values(saves).some((s) => s.kind !== 'amount' && s.error === null);

  return {
    pick,
    bump,
    refocus,
    reshaping: reshapingNow,
    checking,
    notice,
    adding: arrived ? null : (own ?? null),
    failedIn: (meal: PlanDeckMeal): string | null => {
      for (const o of meal.options) {
        const line =
          o.sheet.rows.map((r) => saves[r.id]?.error).find((e) => typeof e === 'string') ??
          adds[o.key]?.error;
        if (typeof line === 'string')
          return meal.options.length < 2 ? line : `Option ${o.letter}. ${line}`;
      }
      return null;
    },
    amountOf: (row: PlanDeckSheetRow) => amounts[row.id] ?? row.grams,
    saveOf: (row: PlanDeckSheetRow) => saves[row.id] ?? null,
    step: (row: PlanDeckSheetRow, direction: 1 | -1) => {
      const next = stepped(wanted.current.get(row.id) ?? row.grams, direction);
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
      if (pick === null) return;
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
      if (optionKey !== null)
        setAdds((a) => (typeof a[optionKey]?.error === 'string' ? without(a, optionKey) : a));
    },
  };
};

export type PlanDeckEditModel = ReturnType<typeof usePlanDeckEdit>;
