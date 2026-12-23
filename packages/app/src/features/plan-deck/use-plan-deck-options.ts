'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';
import { usePatchPlan } from '../../api';
import { draftSaveFailure, PLAN_MOVED } from './plan-deck-draft';
import { buildFailure, newestOption, optionCount, removeWords } from './plan-deck-options';
import type { PlanDeckMeal } from './plan-deck-view';

type Building = { mealKey: string; letter: string; key: string | null };
type Failed = { mealKey: string; letter: string; line: string };
type Undo = {
  mealKey: string;
  key: string;
  letter: string;
  before: string;
  busy: boolean;
  error: string;
};

const NOT_ASKED = {
  open: false,
  mealKey: '',
  key: '',
  title: '',
  line: '',
  removed: '',
  error: '',
  busy: false,
};

export const usePlanDeckOptions = ({
  clientId,
  planId,
  meals,
  page,
  covered,
  say,
  moved,
  refetch,
  choose,
  bump,
  build,
  leave,
}: {
  clientId: string;
  planId: string | null;
  meals: readonly PlanDeckMeal[];
  page: RefObject<HTMLElement | null>;
  covered: () => boolean;
  say: (text: string) => void;
  moved: () => void;
  refetch: () => void;
  choose: (mealKey: string, optionKey: string) => void;
  bump: (optionKey: string) => void;
  build: (add: NonNullable<PlanDeckMeal['add']>) => void;
  leave: () => void;
}) => {
  const patch = usePatchPlan(planId ?? '', clientId);
  const [choice, setChoice] = useState<{ open: boolean; mealKey: string }>({
    open: false,
    mealKey: '',
  });
  const [building, setBuilding] = useState<Building | null>(null);
  const [failed, setFailed] = useState<Failed | null>(null);
  const [undo, setUndo] = useState<Undo | null>(null);
  const [ask, setAsk] = useState(NOT_ASKED);
  const focusAt = useRef<string | null>(null);

  const mealOf = (key: string) => meals.find((m) => m.key === key) ?? null;
  const choiceMeal = mealOf(choice.mealKey);

  useEffect(() => {
    const at = focusAt.current;
    if (at === null || page.current === null) return;
    const target = page.current.querySelector<HTMLElement>(at);
    if (target === null) return;
    focusAt.current = null;
    if (!covered()) target.focus({ preventScroll: true });
  });

  useEffect(() => {
    if (!building?.key) return;
    const { mealKey, key, letter } = building;
    const meal = mealOf(mealKey);
    const at = meal?.options.findIndex((o) => o.key === key) ?? -1;
    const option = meal?.options[at];
    if (meal === null || option === undefined) return;
    setBuilding(null);
    choose(mealKey, key);
    bump(key);
    setUndo({
      mealKey,
      key,
      letter: option.letter,
      before: meal.options[at - 1]?.key ?? key,
      busy: false,
      error: '',
    });
    focusAt.current = `[data-meal="${mealKey}"] [aria-pressed="true"]`;
    say(
      `Option ${letter} added to ${meal.name}, ${option.kcal} kilocalories, ${option.rangeWords}.`,
    );
  }, [building, meals]);

  const refused = (operation: string, cause: unknown): string | null => {
    console.error(`[plan.${operation}] failed`, { clientId, planId, cause });
    const failure = draftSaveFailure(cause);
    if (failure.kind === 'failed') return failure.line;
    moved();
    say(PLAN_MOVED);
    return null;
  };

  const plan = async (mealKey: string) => {
    const meal = mealOf(mealKey);
    if (!meal?.add || building !== null) return;
    const { letter } = meal.add;
    const { mealIndex } = meal.add.sheet.edit;
    setChoice((c) => ({ ...c, open: false }));
    setFailed(null);
    setUndo(null);
    setBuilding({ mealKey, letter, key: null });
    say(`Building option ${letter} for ${meal.name}.`);
    try {
      const made = await patch.mutateAsync([{ op: 'add-option', mealIndex }]);
      setBuilding({ mealKey, letter, key: `${mealIndex}.${newestOption(made, mealIndex)}` });
    } catch (cause) {
      console.error('[plan.add-option] failed', { clientId, planId, cause });
      setBuilding(null);
      const failure = buildFailure(cause, meal, 'Nothing was added.');
      if (failure.kind === 'moved') {
        moved();
        say(PLAN_MOVED);
        return;
      }
      setFailed({ mealKey, letter, line: failure.line });
      if (failure.lost) refetch();
    }
  };

  return {
    choice: {
      open: choice.open && choiceMeal !== null && choiceMeal.add !== null,
      meal: choiceMeal,
      close: () => setChoice((c) => ({ ...c, open: false })),
      plan: () => void plan(choice.mealKey),
      self: () => {
        if (!choiceMeal?.add) return;
        setChoice((c) => ({ ...c, open: false }));
        setFailed(null);
        setUndo(null);
        build(choiceMeal.add);
      },
    },
    workOf: (meal: PlanDeckMeal) => ({
      add:
        meal.add === null || building?.mealKey === meal.key || failed?.mealKey === meal.key
          ? null
          : meal.add.letter,
      held: building !== null,
      building: building?.mealKey === meal.key ? building : null,
      failed: failed?.mealKey === meal.key && failed.letter === meal.add?.letter ? failed : null,
      undo:
        undo?.mealKey === meal.key && meal.options.some((o) => o.key === undo.key) ? undo : null,
    }),
    edited: () => setUndo(null),
    show: (mealKey: string) => {
      if (building !== null) return;
      setUndo(null);
      setChoice({ open: true, mealKey });
    },
    again: (mealKey: string) => void plan(mealKey),
    self: (mealKey: string) => {
      const add = mealOf(mealKey)?.add ?? null;
      if (add === null) return;
      setFailed(null);
      setUndo(null);
      build(add);
    },
    undo: async () => {
      if (undo === null || undo.busy) return;
      const { mealKey, key, letter, before } = undo;
      const meal = mealOf(mealKey);
      const option = meal?.options.find((o) => o.key === key)?.sheet.edit ?? null;
      if (meal === null || option === null) return;
      setUndo({ ...undo, busy: true, error: '' });
      try {
        await patch.mutateAsync([
          { op: 'remove-option', mealIndex: option.mealIndex, option: option.option },
        ]);
        choose(mealKey, before);
        setUndo(null);
        focusAt.current = `[data-add="${mealKey}"]`;
        say(`Option ${letter} removed. ${meal.name} has ${optionCount(meal.options.length - 1)}.`);
      } catch (cause) {
        const line = refused('undo-option', cause);
        setUndo(line === null ? null : { ...undo, busy: false, error: line });
      }
    },
    remove: {
      ...ask,
      show: (key: string) => {
        const meal = meals.find((m) => m.options.some((o) => o.key === key));
        if (meal === undefined || meal.options.length < 2) return;
        setAsk({
          ...NOT_ASKED,
          open: true,
          mealKey: meal.key,
          key,
          ...removeWords(meal, key),
        });
      },
      keep: () => {
        if (!ask.busy) setAsk((a) => ({ ...a, open: false }));
      },
      act: async () => {
        const meal = mealOf(ask.mealKey);
        const at = meal?.options.findIndex((o) => o.key === ask.key) ?? -1;
        const option = meal?.options[at]?.sheet.edit ?? null;
        if (ask.busy || meal === null || option === null) return;
        setAsk((a) => ({ ...a, busy: true, error: '' }));
        try {
          await patch.mutateAsync([
            { op: 'remove-option', mealIndex: option.mealIndex, option: option.option },
          ]);
          const next = meal.options[Math.min(at, meal.options.length - 2)];
          if (next !== undefined) choose(meal.key, next.key);
          setUndo(null);
          focusAt.current = `[data-meal="${meal.key}"] :is([aria-pressed="true"],.op)`;
          setAsk((a) => ({ ...a, open: false, busy: false }));
          leave();
          say(ask.removed);
        } catch (cause) {
          const line = refused('remove-option', cause);
          setAsk((a) => ({ ...a, open: line !== null, busy: false, error: line ?? '' }));
        }
      },
    },
  };
};

export type PlanDeckOptionsModel = ReturnType<typeof usePlanDeckOptions>;
export type PlanDeckMealWork = ReturnType<PlanDeckOptionsModel['workOf']>;
