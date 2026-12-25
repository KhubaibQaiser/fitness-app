'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Food, PlanItem, PlanOp, ShownFood } from '@gymos/contracts';
import { useEditPlan, useRegenerateMeal } from '../../api';
import { amountText, portionGrams, startAmount, stepped } from './plan-deck-amount';
import { itemSaveFailure, PLAN_MOVED, unanswered, unsureAdd } from './plan-deck-draft';
import { planFailedSaves } from './plan-deck-failed-saves';
import { buildFailure } from './plan-deck-options';
import { shownOption, type OwnChange } from './plan-deck-shown';
import {
  capital,
  thousands,
  type PlanDeckMeal,
  type PlanDeckSheet,
  type PlanDeckSheetRow,
} from './plan-deck-view';
import { usePlanDeckShown } from './use-plan-deck-shown';

type Asked = {
  planId: string;
  readAt: number;
  met: (items: readonly PlanItem[]) => boolean;
  done: () => void;
};
type Save = {
  kind: 'amount' | 'swap' | 'remove';
  error: string | null;
  retry: (() => void) | null;
  unsure: boolean;
  asked: Asked | null;
};
type Target = {
  planId: string;
  key: string;
  edit: NonNullable<PlanDeckSheet['edit']>;
  shown: ShownFood[];
};
type Picking = { to: Target } & (
  { kind: 'add'; known: ReadonlySet<string> } | { kind: 'swap'; row: PlanDeckSheetRow }
);
type Renew = {
  planId: string;
  optionKey: string;
  error: string | null;
  lost: boolean;
  retry: (() => void) | null;
  isAway: boolean;
};
export type PlanDeckMealFailure = { id: string; line: string; retry: (() => void) | null };
type Adding = {
  to: Target;
  foodId: string;
  known: ReadonlySet<string> | null;
  readAt: number | null;
  name: string;
  amount: string;
  saved: boolean;
  error: string | null;
  retry: (() => void) | null;
  isAway: boolean;
};
type Told = { optionKey: string; text: string };

const RANGE = {
  in: 'in range',
  off: 'out of range',
  allergy: 'out of range',
  none: 'not checked against its range',
} as const;

const BUSY = { error: null, retry: null, unsure: false, asked: null };

const NOT_FAILED = { error: null, lost: false, retry: null, isAway: false };

const without = <T>(all: Readonly<Record<string, T>>, id: string): Record<string, T> =>
  Object.fromEntries(Object.entries(all).filter(([key]) => key !== id));

export const usePlanDeckEdit = ({
  clientId,
  planId,
  items,
  readAt,
  optionKey,
  sheet,
  meal,
  checking,
  stale,
  outdated,
  say,
  reload,
  reopen,
  edited,
  added,
  confirmed,
}: {
  clientId: string;
  planId: string | null;
  items: readonly PlanItem[];
  readAt: number;
  optionKey: string | null;
  sheet: PlanDeckSheet | null;
  meal: Pick<PlanDeckMeal, 'name' | 'aimKcal'> | null;
  checking: boolean;
  stale: boolean;
  outdated: boolean;
  say: (text: string) => void;
  reload: () => void;
  reopen: (optionKey: string) => void;
  edited: () => void;
  added: (optionKey: string) => void;
  confirmed: (own: OwnChange) => void;
}) => {
  const { change } = planFailedSaves(clientId);
  const patch = useEditPlan(clientId, change);
  const regenerate = useRegenerateMeal(clientId, change);
  const [renew, setRenew] = useState<Renew | null>(null);
  const [fitted, setFitted] = useState<Renew | null>(null);
  const [amounts, setAmounts] = useState<Readonly<Record<string, number>>>({});
  const [saves, setSaves] = useState<Readonly<Record<string, Save>>>({});
  const [adds, setAdds] = useState<Readonly<Record<string, Adding>>>({});
  const [pick, setPick] = useState<Picking | null>(null);
  const [notice, setNotice] = useState('');
  const isShown = usePlanDeckShown();
  const isNoticeAway = useRef(false);
  const notify = (text: string) => {
    isNoticeAway.current = !isShown.current;
    setNotice(text);
  };
  const [told, setTold] = useState<Told | null>(null);
  const [bump, setBump] = useState<{ optionKey: string; n: number } | null>(null);
  const wanted = useRef(new Map<string, number>());
  const stepping = useRef(new Set<string>());
  const reshaping = useRef(false);
  const refocus = useRef<string | null>(null);
  const lastRead = useRef(readAt);
  const shownPlan = useRef(planId);
  const lastItems = useRef(items);
  useEffect(() => {
    lastRead.current = readAt;
    shownPlan.current = planId;
    lastItems.current = items;
  });
  const known = new Set(sheet?.rows.map((r) => r.id));
  const drawn = useRef({ outdated, known });
  useEffect(() => {
    drawn.current = { outdated, known };
  });
  const optionMoved = (before: ReadonlySet<string>): boolean =>
    before.size > 0 &&
    (drawn.current.outdated || [...before].every((id) => !drawn.current.known.has(id)));
  const visit = useRef(0);
  useLayoutEffect(
    () => () => {
      visit.current += 1;
    },
    [],
  );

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

  const addOf = (key: string) => (adds[key]?.to.planId === planId ? adds[key] : undefined);
  const own = optionKey === null ? undefined : addOf(optionKey);
  const renewing = renew?.planId === planId ? renew : null;
  const fitting = fitted?.planId === planId && fitted.optionKey === optionKey ? fitted : null;
  const landed = ({ to, foodId, known }: Adding): boolean =>
    known !== null &&
    to.planId === planId &&
    items.some(
      (i) =>
        i.mealIndex === to.edit.mealIndex &&
        i.day === to.edit.option &&
        i.foodId === foodId &&
        !known.has(i.id),
    );
  const arrived = own !== undefined && landed(own);
  useEffect(() => {
    if (Object.values(adds).some(landed))
      setAdds((all) => Object.fromEntries(Object.entries(all).filter(([, a]) => !landed(a))));
  }, [adds, items]);

  useEffect(() => {
    if (items.length === 0) return;
    const isGone = (x: { error: string | null }, of: string, key: string): boolean => {
      const [mealIndex, option] = key.split('.').map(Number);
      const held = items.filter((i) => i.mealIndex === mealIndex).map((i) => i.day);
      return x.error !== null && of === planId && Number(option) > Math.max(0, ...held) + 1;
    };
    const dropGone = (r: Renew | null) =>
      r !== null && isGone(r, r.planId, r.optionKey) ? null : r;
    setRenew(dropGone);
    setFitted(dropGone);
    setAdds((all) =>
      Object.entries(all).some(([key, a]) => isGone(a, a.to.planId, key))
        ? Object.fromEntries(Object.entries(all).filter(([key, a]) => !isGone(a, a.to.planId, key)))
        : all,
    );
  }, [adds, renew, fitted, items, planId]);

  const target: Target | null =
    planId === null || optionKey === null || !sheet?.edit
      ? null
      : { planId, key: optionKey, edit: sheet.edit, shown: shownOption(items, sheet.edit) };

  const settle = (id: string, kind: Save['kind']) => {
    wanted.current.delete(id);
    setAmounts((a) => without(a, id));
    setSaves((s) => (s[id]?.kind === kind ? without(s, id) : s));
  };

  useEffect(() => {
    for (const [id, save] of Object.entries(saves)) {
      const { asked } = save;
      if (asked === null || asked.readAt === readAt) continue;
      if (asked.planId === planId && asked.met(items)) {
        settle(id, save.kind);
        asked.done();
      } else setSaves((s) => (s[id] === save ? { ...s, [id]: { ...save, asked: null } } : s));
    }
  }, [saves, items, readAt]);

  const clear = () => {
    wanted.current.clear();
    setAmounts({});
    setSaves({});
    setAdds({});
    setRenew(null);
    setFitted(null);
    setPick(null);
  };

  const refused = (operation: string, cause: unknown, { planId, key }: Target, from: number) => {
    console.error(`[plan.${operation}] failed`, { clientId, planId, cause });
    const failure = itemSaveFailure(cause);
    if (from === visit.current && planId === shownPlan.current) reopen(key);
    if (failure.kind === 'failed') return failure;
    clear();
    notify(PLAN_MOVED);
    reload();
    return null;
  };

  const ask = (cause: unknown, to: Target, met: Asked['met'], done: () => void) => {
    if (!unanswered(cause)) return { unsure: false, asked: null };
    reload();
    return { unsure: true, asked: { planId: to.planId, readAt: lastRead.current, met, done } };
  };

  const again = (focus: string, run: () => void) => () => {
    refocus.current = focus;
    run();
  };

  const nowShown = (to: Target): Target =>
    drawn.current.outdated ? to : { ...to, shown: shownOption(lastItems.current, to.edit) };

  const isSameOption = ({ shown, edit }: Target): boolean => {
    const now = shownOption(lastItems.current, edit);
    return shown.length === 0
      ? now.length === 0
      : now.some((f) => shown.some((s) => s.id === f.id));
  };
  const isSameFood = ({ shown }: Target, id: string): boolean => {
    const was = shown.find((f) => f.id === id);
    const now = lastItems.current.find((i) => i.id === id);
    return was !== undefined && was.foodId === now?.foodId;
  };
  const ifStill = (isStill: () => boolean, forget: () => void, run: () => void) => () => {
    if (isStill()) {
      run();
      return;
    }
    forget();
    notify(PLAN_MOVED);
  };

  const forgetFit = () => setFitted((f) => (f !== null && f.error !== null ? null : f));

  const begin = () => {
    edited();
    notify('');
    forgetFit();
  };

  const saveAmount = async (row: PlanDeckSheetRow, to: Target) => {
    if (stepping.current.has(row.id)) return;
    begin();
    stepping.current.add(row.id);
    const from = visit.current;
    setSaves((s) => ({ ...s, [row.id]: { kind: 'amount', ...BUSY } }));
    let saved: number | undefined;
    const tell = (amount: number) =>
      setTold({
        optionKey: to.key,
        text: `${row.name} ${amountText(row.name, amount, row.unit)}.`,
      });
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
      tell(next);
    } catch (cause) {
      const last = wanted.current.get(row.id);
      const failure = refused('amount', cause, to, from);
      if (failure === null || last === undefined) return;
      const asked = ask(
        cause,
        to,
        (all) =>
          all.some((i) => i.id === row.id && i.portionGrams === portionGrams(last, row.unit)),
        () => tell(last),
      );
      setSaves((s) => ({
        ...s,
        [row.id]: {
          kind: 'amount',
          error: failure.line,
          retry: failure.retry
            ? again(
                `swap-${row.id}`,
                ifStill(
                  () => isSameFood(to, row.id),
                  () => settle(row.id, 'amount'),
                  () => void saveAmount(row, to),
                ),
              )
            : null,
          ...asked,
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
    met: Asked['met'],
    done: () => void,
    own: OwnChange,
  ) => {
    if (reshaping.current) return;
    reshaping.current = true;
    const from = visit.current;
    begin();
    setSaves((s) => ({ ...s, [row.id]: { kind, ...BUSY } }));
    try {
      await patch.mutateAsync({ planId: to.planId, ops: [op] });
      settle(row.id, kind);
      done();
    } catch (cause) {
      const failure = refused(kind, cause, to, from);
      if (failure === null) return;
      const asked = ask(cause, to, met, () => {
        setPick((p) => p && { ...p, to: { ...p.to, shown: own(p.to.shown) } });
        confirmed(own);
        done();
      });
      setSaves((s) => ({
        ...s,
        [row.id]: {
          kind,
          error: failure.line,
          retry: failure.retry
            ? again(
                `swap-${row.id}`,
                ifStill(
                  () => isSameFood(to, row.id),
                  () => settle(row.id, kind),
                  () => void reshape(row, to, kind, op, met, done, own),
                ),
              )
            : null,
          ...asked,
        },
      }));
    } finally {
      reshaping.current = false;
    }
  };

  const add = async (food: Food, to: Target, known: ReadonlySet<string>) => {
    if (reshaping.current) return;
    reshaping.current = true;
    const from = visit.current;
    const name = capital(food.name);
    const start = startAmount(food.unit);
    const amount = amountText(name, start, food.unit);
    begin();
    const row = {
      to,
      foodId: food.id,
      known: null,
      readAt: null,
      saved: false,
      name,
      amount,
      error: null,
      retry: null,
      isAway: false,
    };
    const show = (next: Adding) => setAdds((a) => ({ ...a, [to.key]: next }));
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
            shown: to.shown,
          },
        ],
      });
      show({ ...row, saved: true });
      added(to.key);
      say(`${name}, ${amount}, added to option ${to.edit.letter}. Saved.`);
    } catch (cause) {
      const failure = refused('add', cause, to, from);
      if (failure === null) return;
      if (unanswered(cause)) {
        show({
          ...row,
          known,
          readAt: lastRead.current,
          error: unsureAdd(cause),
          isAway: !isShown.current,
        });
        reload();
        return;
      }
      show({
        ...row,
        error: failure.line,
        retry: failure.retry
          ? again(
              'done',
              ifStill(
                () => (drawn.current.outdated ? known.size === 0 : isSameOption(to)),
                () => setAdds((a) => without(a, to.key)),
                () => void add(food, nowShown(to), known),
              ),
            )
          : null,
        isAway: !isShown.current,
      });
    } finally {
      reshaping.current = false;
    }
  };

  const newMeal = async (to: Target) => {
    if (reshaping.current || meal === null) return;
    reshaping.current = true;
    const from = visit.current;
    refocus.current = 'new';
    begin();
    const wasLost = renewing?.optionKey === to.key && renewing.lost;
    setRenew({ ...NOT_FAILED, planId: to.planId, optionKey: to.key });
    try {
      await regenerate.mutateAsync({
        planId: to.planId,
        day: to.edit.option,
        mealIndex: to.edit.mealIndex,
        shown: to.shown,
      });
      setRenew(null);
      setAdds((a) => without(a, to.key));
      setBump((b) => ({ optionKey: to.key, n: (b?.n ?? 0) + 1 }));
      setTold({ optionKey: to.key, text: `New meal for option ${to.edit.letter}.` });
    } catch (cause) {
      if (refused('regenerate-meal', cause, to, from) === null) return;
      const failure = buildFailure(cause, meal, {
        no: 'Nothing was changed.',
        unsure: 'the meal may have changed. Check it before you try again.',
        wasLost,
      });
      if (failure.kind === 'moved') return;
      setRenew({
        planId: to.planId,
        optionKey: to.key,
        error: failure.line,
        lost: failure.lost,
        retry: failure.lost
          ? null
          : ifStill(
              () => isSameOption(to),
              () => setRenew(null),
              () => void newMeal(nowShown(to)),
            ),
        isAway: !isShown.current,
      });
      if (failure.lost) reload();
    } finally {
      reshaping.current = false;
    }
  };

  const fit = async (to: Target, rows: readonly PlanDeckSheetRow[]) => {
    if (reshaping.current || meal === null) return;
    reshaping.current = true;
    const from = visit.current;
    refocus.current = 'fit';
    edited();
    notify('');
    const wasLost = fitting?.lost === true;
    setFitted({ ...NOT_FAILED, planId: to.planId, optionKey: to.key });
    try {
      await patch.mutateAsync({
        planId: to.planId,
        ops: [
          {
            op: 'fit-amounts',
            mealIndex: to.edit.mealIndex,
            option: to.edit.option,
            shown: to.shown,
          },
        ],
      });
      for (const row of rows) settle(row.id, 'amount');
      setFitted(null);
      refocus.current = 'done';
      setTold({ optionKey: to.key, text: 'Amounts fitted.' });
    } catch (cause) {
      if (refused('fit-amounts', cause, to, from) === null) return;
      const failure = buildFailure(cause, meal, {
        no: 'Nothing was changed.',
        unsure: 'the meal may have changed. Check it before you try again.',
        wasLost,
        foods: items,
      });
      if (failure.kind === 'moved') return;
      setFitted({
        planId: to.planId,
        optionKey: to.key,
        error: failure.line,
        lost: failure.lost,
        retry: failure.lost
          ? null
          : ifStill(
              () => isSameOption(to),
              () => setFitted(null),
              () => void fit(nowShown(to), rows),
            ),
        isAway: !isShown.current,
      });
      if (failure.lost) reload();
    } finally {
      reshaping.current = false;
    }
  };

  const failures = [
    ...Object.entries(saves)
      .filter(([id, s]) => s.error !== null && items.some((i) => i.id === id))
      .map(([, s]) => s.unsure),
    ...Object.values(adds)
      .filter((a) => a.error !== null && a.to.planId === planId && !landed(a))
      .map((a) => a.known !== null),
    ...[renewing, fitted?.planId === planId ? fitted : null].flatMap((r) =>
      typeof r?.error === 'string' ? [r.lost] : [],
    ),
  ];

  const reshapingNow =
    (renew !== null && renew.error === null) ||
    (fitted !== null && fitted.error === null) ||
    Object.values(adds).some((a) => !a.saved && a.error === null) ||
    Object.values(saves).some((s) => s.kind !== 'amount' && s.error === null);
  const waits = reshapingNow || outdated;
  const fitWaits = waits || Object.values(saves).some((s) => s.error === null);

  const close = (isLeaving: boolean) => {
    const isKept = ({ isAway }: { isAway: boolean }) => isLeaving && isAway;
    setPick(null);
    if (!isKept({ isAway: isNoticeAway.current })) notify('');
    setFitted((f) => (typeof f?.error === 'string' && !isKept(f) ? null : f));
    setRenew((r) => (r?.optionKey === optionKey && r.error !== null && !isKept(r) ? null : r));
    if (optionKey === null) return;
    setAdds((a) => {
      const mine = a[optionKey];
      if (typeof mine?.error !== 'string' || isKept(mine)) return a;
      const isWaiting = mine.known !== null && mine.readAt === readAt;
      return isWaiting ? a : without(a, optionKey);
    });
  };

  return {
    pick,
    bump,
    refocus,
    reshaping: reshapingNow,
    waits,
    unsaved: failures.filter((unsure) => !unsure).length,
    unsure: failures.filter((unsure) => unsure).length,
    clientId,
    clear,
    checking,
    notice,
    notify,
    adding:
      own === undefined || arrived || (own.saved && (sheet?.rows.length ?? 0) > 0) ? null : own,
    renew: renewing?.optionKey === optionKey ? renewing : null,
    newMeal: () => {
      if (target !== null && !waits) void newMeal(target);
    },
    fitting,
    fitWaits,
    fit: () => {
      if (target !== null && sheet !== null && !fitWaits) void fit(target, sheet.rows);
    },
    bumpAt: (key: string) => setBump((b) => ({ optionKey: key, n: (b?.n ?? 0) + 1 })),
    failuresIn: (meal: PlanDeckMeal): PlanDeckMealFailure[] => {
      const all = meal.add === null ? meal.options : [...meal.options, meal.add];
      const found = all.flatMap((o) => {
        const added = addOf(o.key);
        const fit = fitted?.planId === planId && fitted.optionKey === o.key ? fitted : undefined;
        const renewed = renewing?.optionKey === o.key ? renewing : undefined;
        return [
          ...o.sheet.rows.map((r) => ({ id: r.id, food: r.name, of: saves[r.id] })),
          { id: 'new-meal', food: null, of: renewed },
          { id: 'fit', food: null, of: fit },
          { id: 'add', food: added?.name ?? null, of: added },
        ].flatMap(({ id, food, of }) =>
          typeof of?.error === 'string'
            ? [{ id: `${o.key}.${id}`, letter: o.letter, food, line: of.error, retry: of.retry }]
            : [],
        );
      });
      return found.map(({ id, letter, food, line, retry }) => ({
        id,
        line: [
          ...(all.length < 2 ? [] : [`Option ${letter}.`]),
          ...(found.length < 2 || food === null ? [] : [`${food}.`]),
          line,
        ].join(' '),
        retry:
          retry === null
            ? null
            : () => {
                retry();
                refocus.current = null;
              },
      }));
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
      void reshape(
        row,
        target,
        'remove',
        { op: 'remove', itemId: row.id },
        (all) => all.every((i) => i.id !== row.id),
        () => {
          refocus.current = 'done';
          setTold({ optionKey: target.key, text: `${row.name} removed.` });
        },
        (foods) => foods.filter((f) => f.id !== row.id),
      );
    },
    startAdd: () => {
      if (!waits && target !== null) setPick({ kind: 'add', to: target, known });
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
        if (stale) notify(PLAN_MOVED);
        else void add(food, target, known);
        return;
      }
      const { to } = pick;
      setPick(null);
      if (pick.kind === 'add') refocus.current = 'add';
      if (to.planId !== planId || (pick.kind === 'add' && optionMoved(pick.known))) {
        notify(PLAN_MOVED);
        return;
      }
      if (pick.kind === 'add') {
        void add(food, to, known);
        return;
      }
      const { row } = pick;
      refocus.current = `swap-${row.id}`;
      wanted.current.delete(row.id);
      setAmounts((all) => without(all, row.id));
      void reshape(
        row,
        to,
        'swap',
        { op: 'swap', itemId: row.id, foodId: food.id },
        (all) => all.some((i) => i.id === row.id && i.foodId === food.id),
        () => {
          say('Food swapped.');
          setBump((b) => ({ optionKey: to.key, n: (b?.n ?? 0) + 1 }));
        },
        (foods) => foods.map((f) => (f.id === row.id ? { ...f, foodId: food.id } : f)),
      );
    },
    closed: () => close(false),
    hidden: () => close(true),
  };
};

export type PlanDeckEditModel = ReturnType<typeof usePlanDeckEdit>;
