'use client';

import { useEffect, useRef, useState } from 'react';
import type { Food, PlanItem } from '@gymos/contracts';
import { amountText } from '@gymos/core/units';
import { useEditPlan, useRegenerateMeal } from '../../api';
import { startAmount, stepped } from './plan-deck-amount';
import { isInList, portionOf, swappedTo, type ChangeKind } from './plan-deck-changes';
import type { RefusedFood } from './plan-deck-changes-failure';
import { draftSaveFailure, PLAN_MOVED } from './plan-deck-draft';
import { buildFailure } from './plan-deck-options';
import { needsReason, reasonLine } from './plan-deck-reason';
import { shownOption } from './plan-deck-shown';
import {
  capital,
  thousands,
  type PlanDeckMeal,
  type PlanDeckSheet,
  type PlanDeckSheetRow,
} from './plan-deck-view';
import { usePlanDeckReasonSheet } from './use-plan-deck-reason-sheet';
import type { PlanDeckSaveModel } from './use-plan-deck-save';
import { usePlanDeckVisit } from './use-plan-deck-visit';

type Target = { planId: string; key: string; edit: NonNullable<PlanDeckSheet['edit']> };
type Picking = { to: Target } & (
  { kind: 'add'; known: ReadonlySet<string> } | { kind: 'swap'; row: PlanDeckSheetRow }
);
type Renew = {
  planId: string;
  optionKey: string;
  error: string | null;
  lost: boolean;
  reason?: string;
};
type Told = { optionKey: string; text: string };

const RANGE = {
  in: 'in range',
  off: 'out of range',
  allergy: 'out of range',
  none: 'not checked against its range',
} as const;

const UNSURE = 'the meal may have changed. Check it before you try again.';

export const usePlanDeckEdit = ({
  clientId,
  planId,
  save,
  optionKey,
  sheet,
  meal,
  checking,
  stale,
  outdated,
  isHeld,
  refusedLine,
  say,
  reload,
  reopen,
  back,
  edited,
  added,
  leave,
}: {
  clientId: string;
  planId: string | null;
  save: PlanDeckSaveModel;
  optionKey: string | null;
  sheet: PlanDeckSheet | null;
  meal: Pick<PlanDeckMeal, 'name' | 'aimKcal'> | null;
  checking: boolean;
  stale: boolean;
  outdated: boolean;
  isHeld: boolean;
  refusedLine: (food: RefusedFood) => string;
  say: (text: string) => void;
  reload: () => void;
  reopen: (optionKey: string) => void;
  back: (optionKey: string) => void;
  edited: () => void;
  added: (optionKey: string) => void;
  leave: () => void;
}) => {
  const patch = useEditPlan(clientId);
  const regenerate = useRegenerateMeal(clientId);
  const [renew, setRenew] = useState<Renew | null>(null);
  const [fitted, setFitted] = useState<Renew | null>(null);
  const [pick, setPick] = useState<Picking | null>(null);
  const [notice, setNotice] = useState('');
  const [told, setTold] = useState<Told | null>(null);
  const [bump, setBump] = useState<{ optionKey: string; n: number } | null>(null);
  const asking = useRef(false);
  const refocus = useRef<string | null>(null);
  const shownPlan = useRef(planId);
  useEffect(() => {
    shownPlan.current = planId;
  });
  const known = new Set(sheet?.rows.map((r) => r.id));
  const optionMoved = (before: ReadonlySet<string>): boolean =>
    before.size > 0 && (outdated || [...before].every((id) => !known.has(id)));
  const visit = usePlanDeckVisit();

  const { notTaken } = save;
  const isChecking = save.check === 'out';
  useEffect(() => {
    if (told === null || checking || isChecking) return;
    setTold(null);
    if (notTaken !== null) return;
    const total =
      told.optionKey !== optionKey || save.check === 'failed' ? null : (sheet?.total ?? null);
    say(
      total?.kcal == null
        ? told.text
        : `${told.text} Option total ${thousands.format(total.kcal)} kilocalories, ${RANGE[total.tone]}.`,
    );
  }, [told, checking, isChecking, sheet, optionKey]);

  useEffect(() => {
    if (notTaken === null) return;
    setNotice(refusedLine(notTaken));
  }, [notTaken]);

  const renewing = renew?.planId === planId ? renew : null;
  const fitting = fitted?.planId === planId && fitted.optionKey === optionKey ? fitted : null;
  const target: Target | null =
    planId === null || optionKey === null || !sheet?.edit
      ? null
      : { planId, key: optionKey, edit: sheet.edit };

  const clear = () => {
    setRenew(null);
    setFitted(null);
    setPick(null);
  };
  const forgetFit = () => setFitted((f) => (f !== null && f.error !== null ? null : f));
  const begin = () => {
    edited();
    setNotice('');
    forgetFit();
  };
  const bumpAt = (key: string) => setBump((b) => ({ optionKey: key, n: (b?.n ?? 0) + 1 }));

  const refused = (
    operation: string,
    cause: unknown,
    { planId, key }: Target,
    isSameVisit: () => boolean,
  ) => {
    console.error(`[plan.${operation}] failed`, { clientId, planId, cause });
    if (isSameVisit() && planId === shownPlan.current) reopen(key);
    if (draftSaveFailure(cause).kind === 'failed') return false;
    clear();
    setNotice(PLAN_MOVED);
    reload();
    return true;
  };

  const planner = async (
    {
      name,
      focus,
      done,
      set,
    }: {
      name: string;
      focus: string;
      done: string;
      set: (next: Renew | null, isSameVisit: boolean) => void;
    },
    to: Target,
    wasLost: boolean,
    send: (items: readonly PlanItem[]) => Promise<unknown>,
  ) => {
    if (asking.current || meal === null) return;
    asking.current = true;
    const isSameVisit = visit();
    try {
      const plan = await save.first();
      if (plan === null) {
        leave();
        return;
      }
      refocus.current = focus;
      begin();
      set({ planId: to.planId, optionKey: to.key, error: null, lost: false }, isSameVisit());
      try {
        await send(plan.items);
        set(null, isSameVisit());
        setTold({ optionKey: to.key, text: done });
      } catch (cause) {
        if (needsReason(cause)) {
          set(null, isSameVisit());
          if (!isSameVisit()) return;
          leave();
          reasonSheet.ask(to, {
            line: reasonLine('A new meal is not built', cause.detail),
            actLabel: 'Override and build',
          });
          return;
        }
        if (refused(name, cause, to, isSameVisit)) return;
        const failure = buildFailure(cause, meal, {
          no: 'Nothing was changed.',
          unsure: UNSURE,
          wasLost,
          foods: plan.items,
        });
        if (failure.kind === 'moved') return;
        set(
          { planId: to.planId, optionKey: to.key, error: failure.line, lost: failure.lost },
          isSameVisit(),
        );
        if (failure.lost) reload();
      }
    } finally {
      asking.current = false;
    }
  };

  const newMeal = (to: Target, reason?: string) =>
    planner(
      {
        name: 'regenerate-meal',
        focus: 'new',
        done: `New meal for option ${to.edit.letter}.`,
        set: (next, isSameVisit) =>
          setRenew(
            next === null || reason === undefined || !isSameVisit ? next : { ...next, reason },
          ),
      },
      to,
      renewing?.optionKey === to.key && renewing.lost,
      async (items) => {
        await regenerate.mutateAsync({
          planId: to.planId,
          day: to.edit.option,
          mealIndex: to.edit.mealIndex,
          shown: shownOption(items, to.edit),
          ...(reason === undefined ? {} : { reason }),
        });
        bumpAt(to.key);
      },
    );

  const reasonSheet = usePlanDeckReasonSheet<Target>((to, reason) => {
    back(to.key);
    void newMeal(to, reason);
  });

  const fit = (to: Target) =>
    planner(
      { name: 'fit-amounts', focus: 'fit', done: 'Amounts fitted.', set: setFitted },
      to,
      fitting?.lost === true,
      async (items) => {
        await patch.mutateAsync({
          planId: to.planId,
          ops: [
            {
              op: 'fit-amounts',
              mealIndex: to.edit.mealIndex,
              option: to.edit.option,
              shown: shownOption(items, to.edit),
            },
          ],
        });
        refocus.current = 'done';
      },
    );

  const isPlanning =
    (renew !== null && renew.error === null) || (fitted !== null && fitted.error === null);
  const waits = isPlanning || isHeld || outdated || save.isSaving || save.isReading;

  const taken = (isTaken: boolean): boolean => {
    if (isTaken) begin();
    else save.explain();
    return isTaken;
  };
  const can = (row: PlanDeckSheetRow, kind: ChangeKind): boolean =>
    !waits &&
    (!save.isFull || isInList(save.list, row.id, kind)) &&
    (kind !== 'swap' || save.canSwap(row.id)) &&
    (kind !== 'remove' || save.canRemove(row.id));

  const add = (food: Food, to: Target) => {
    const { mealIndex, mealSlot, option, letter } = to.edit;
    const name = capital(food.name);
    const amount = startAmount(food.unit);
    if (!taken(save.add({ mealIndex, mealSlot, option }, food, amount))) return;
    added(to.key);
    say(`${name}, ${amountText(name, amount, food.unit)}, added to option ${letter}.`);
  };

  const hasNoAnswer = save.check === 'failed' && save.failure === null;

  return {
    pick,
    bump,
    refocus,
    isFull: save.isFull,
    waits,
    isPlanning,
    can,
    isOut: (row: PlanDeckSheetRow) => row.isOpen === true && isChecking,
    isUnchecked: (row: PlanDeckSheetRow) => row.isOpen === true && hasNoAnswer,
    amountWaits: (row: PlanDeckSheetRow) =>
      save.isFull && swappedTo(save.list.saved[row.id]) !== null && !can(row, 'step'),
    swapWaits: (row: PlanDeckSheetRow) =>
      save.isFull && portionOf(save.list.saved[row.id]) !== null && !can(row, 'swap'),
    canRemoveOption: target === null || save.canRemoveOption(target.edit),
    clientId,
    clear,
    checking: checking || (isChecking && sheet?.isOpen === true),
    isChecking,
    hasNoAnswer,
    count: save.count,
    checkAgain: save.checkAgain,
    explain: save.explain,
    notice,
    notify: setNotice,
    renew: renewing?.optionKey === optionKey ? renewing : null,
    newMeal: () => {
      if (target !== null && !waits)
        void newMeal(target, renewing?.optionKey === target.key ? renewing.reason : undefined);
    },
    reason: {
      ...reasonSheet,
      close: () => {
        const to = reasonSheet.target;
        reasonSheet.close();
        if (to !== null) back(to.key);
      },
    },
    leaveReason: reasonSheet.close,
    fitting,
    fit: () => {
      if (target !== null && !waits) void fit(target);
    },
    bumpAt,
    failedIn: (meal: PlanDeckMeal): string | null => {
      const failed = meal.options.find((o) => o.key === renewing?.optionKey);
      if (failed === undefined || typeof renewing?.error !== 'string') return null;
      return meal.options.length + (meal.add === null ? 0 : 1) < 2
        ? renewing.error
        : `Option ${failed.letter}. ${renewing.error}`;
    },
    step: (row: PlanDeckSheetRow, direction: 1 | -1) => {
      if (target === null || waits || row.amount === null) return;
      const next = stepped(row.amount, row.unit, direction);
      if (next === null || !taken(save.setAmount(row.id, next, row.unit))) return;
      setTold({
        optionKey: target.key,
        text: `${row.name} ${amountText(row.name, next, row.unit)}.`,
      });
    },
    remove: (row: PlanDeckSheetRow) => {
      if (target === null || sheet === null || sheet.rows.length < 2 || waits) return;
      if (!taken(save.removeFood(row.id))) return;
      refocus.current = 'done';
      setTold({ optionKey: target.key, text: `${row.name} removed.` });
    },
    startAdd: () => {
      if (target === null || waits) return;
      if (save.isFull || save.isMoved()) save.explain();
      else setPick({ kind: 'add', to: target, known });
    },
    startSwap: (row: PlanDeckSheetRow) => {
      if (target === null || waits) return;
      if (can(row, 'swap') && !save.isMoved()) setPick({ kind: 'swap', row, to: target });
      else save.explain();
    },
    leavePick: () => {
      if (pick === null) return;
      refocus.current = pick.kind === 'add' ? 'add' : `swap-${pick.row.id}`;
      setPick(null);
    },
    choose: (food: Food) => {
      if (isHeld) return;
      if (pick === null) {
        if (target === null) return;
        if (stale) setNotice(PLAN_MOVED);
        else add(food, target);
        return;
      }
      const { to } = pick;
      setPick(null);
      refocus.current = pick.kind === 'add' ? 'add' : `swap-${pick.row.id}`;
      const isGone = pick.kind === 'add' ? optionMoved(pick.known) : !known.has(pick.row.id);
      if (to.planId !== planId || isGone) {
        setNotice(PLAN_MOVED);
        return;
      }
      if (pick.kind === 'add') {
        add(food, to);
        return;
      }
      if (!taken(save.swap(pick.row.id, food))) return;
      say('Food swapped.');
      bumpAt(to.key);
    },
    closed: () => {
      setPick(null);
      setNotice('');
      forgetFit();
      setRenew((r) => (r?.optionKey === optionKey && r.error !== null ? null : r));
    },
  };
};

export type PlanDeckEditModel = ReturnType<typeof usePlanDeckEdit>;
