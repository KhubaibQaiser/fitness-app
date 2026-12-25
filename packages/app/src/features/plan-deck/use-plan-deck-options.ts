'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';
import type { PlanItem, ShownFood } from '@gymos/contracts';
import { useEditPlan } from '../../api';
import type { GdFailure } from '../../glass-deck/gd-failure-line/gd-failure-line-types';
import { draftSaveFailure, PLAN_MOVED, unanswered } from './plan-deck-draft';
import { planFailedSaves } from './plan-deck-failed-saves';
import { buildFailure, newestOption, optionCount, removeWords } from './plan-deck-options';
import { shownOption, type OwnChange } from './plan-deck-shown';
import { isNetworkError, type PlanDeckMeal } from './plan-deck-view';
import { usePlanDeckShown } from './use-plan-deck-shown';

type Building = { planId: string; mealKey: string; letter: string; key: string | null };
type Failed = {
  planId: string;
  mealKey: string;
  letter: string;
  line: string;
  lost: boolean;
  isAway: boolean;
};
type Undo = {
  planId: string;
  mealKey: string;
  key: string;
  foods: string;
  letter: string;
  before: string;
  busy: boolean;
  error: string;
  lost: boolean;
  isAway: boolean;
};

type Ask = {
  open: boolean;
  planId: string;
  mealKey: string;
  key: string;
  shown: ShownFood[];
  title: string;
  line: string;
  removed: string;
  error: string;
  failure: GdFailure | null;
  busy: boolean;
  moved: boolean;
  isAway: boolean;
};
const NOT_ASKED: Ask = {
  open: false,
  planId: '',
  mealKey: '',
  key: '',
  shown: [],
  title: '',
  line: '',
  removed: '',
  error: '',
  failure: null,
  busy: false,
  moved: false,
  isAway: false,
};

const idsOf = (foods: readonly ShownFood[]): string =>
  foods
    .map((f) => f.id)
    .sort()
    .join(' ');

const unsureRemove = (cause: unknown): string =>
  `${isNetworkError(cause) ? 'The connection dropped' : 'Something went wrong'}, so this may not be removed. Check the meal before you try again.`;

export const usePlanDeckOptions = ({
  clientId,
  planId,
  meals,
  items,
  outdated,
  page,
  covered,
  say,
  notify,
  refetch,
  choose,
  bump,
  build,
  leave,
}: {
  clientId: string;
  planId: string | null;
  meals: readonly PlanDeckMeal[];
  items: readonly PlanItem[];
  outdated: boolean;
  page: RefObject<HTMLElement | null>;
  covered: () => boolean;
  say: (text: string) => void;
  notify: (text: string) => void;
  refetch: () => void;
  choose: (mealKey: string, optionKey: string) => void;
  bump: (optionKey: string) => void;
  build: (add: NonNullable<PlanDeckMeal['add']>) => void;
  leave: () => void;
}) => {
  const patch = useEditPlan(clientId, planFailedSaves(clientId).change);
  const [choice, setChoice] = useState<{ open: boolean; mealKey: string }>({
    open: false,
    mealKey: '',
  });
  const [building, setBuilding] = useState<Building | null>(null);
  const [failed, setFailed] = useState<Failed | null>(null);
  const [undo, setUndo] = useState<Undo | null>(null);
  const [ask, setAsk] = useState(NOT_ASKED);
  const isShown = usePlanDeckShown();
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
    if (building === null) return;
    if (building.planId !== planId) {
      setBuilding(null);
      return;
    }
    if (building.key === null) return;
    const { mealKey, key, letter } = building;
    const meal = mealOf(mealKey);
    const at = meal?.options.findIndex((o) => o.key === key) ?? -1;
    const option = meal?.options[at];
    if (meal === null || option === undefined) return;
    setBuilding(null);
    choose(mealKey, key);
    bump(key);
    setUndo({
      planId: building.planId,
      mealKey,
      key,
      foods: option.sheet.edit === null ? '' : idsOf(shownOption(items, option.sheet.edit)),
      letter: option.letter,
      before: meal.options[at - 1]?.key ?? key,
      busy: false,
      error: '',
      lost: false,
      isAway: false,
    });
    focusAt.current = `[data-meal="${mealKey}"] [aria-pressed="true"]`;
    say(
      `Option ${letter} added to ${meal.name}, ${option.kcal} kilocalories, ${option.rangeWords}.`,
    );
  }, [building, meals, planId]);

  const refused = (operation: string, cause: unknown, planId: string) => {
    console.error(`[plan.${operation}] failed`, { clientId, planId, cause });
    const failure = draftSaveFailure(cause);
    const lost = unanswered(cause);
    if (failure.kind === 'moved' || lost) refetch();
    if (failure.kind === 'moved') return { line: PLAN_MOVED, moved: true, lost: false };
    return { line: lost ? unsureRemove(cause) : failure.line, moved: false, lost };
  };

  const plan = async (mealKey: string) => {
    const meal = mealOf(mealKey);
    if (!meal?.add || building !== null || planId === null) return;
    const { letter } = meal.add;
    const { mealIndex } = meal.add.sheet.edit;
    setChoice((c) => ({ ...c, open: false }));
    setFailed(null);
    setUndo(null);
    notify('');
    setBuilding({ planId, mealKey, letter, key: null });
    focusAt.current = `[data-meal="${mealKey}"] .bz5 .stage-l`;
    try {
      const made = await patch.mutateAsync({ planId, ops: [{ op: 'add-option', mealIndex }] });
      setBuilding({
        planId,
        mealKey,
        letter,
        key: `${mealIndex}.${newestOption(made, mealIndex)}`,
      });
    } catch (cause) {
      console.error('[plan.add-option] failed', { clientId, planId, cause });
      setBuilding(null);
      const failure = buildFailure(cause, meal, {
        no: 'Nothing was added.',
        unsure: `option ${letter} may still appear. Check again before you add it.`,
      });
      if (failure.kind === 'moved') {
        refetch();
        notify(PLAN_MOVED);
        focusAt.current = `[data-meal="${mealKey}"] :is([aria-pressed="true"],.op)`;
        return;
      }
      setFailed({
        planId,
        mealKey,
        letter,
        line: failure.line,
        lost: failure.lost,
        isAway: !isShown.current,
      });
      focusAt.current = `[data-meal="${mealKey}"] .fail5 button`;
      if (failure.lost) refetch();
    }
  };

  const failedNow = failed?.planId === planId ? failed : null;
  const undoNow = undo?.planId === planId ? undo : null;

  const failures = [
    failedNow !== null &&
    meals.some((m) => m.key === failedNow.mealKey && m.add?.letter === failedNow.letter)
      ? failedNow
      : null,
    undoNow !== null &&
    undoNow.error !== '' &&
    meals.some((m) => m.options.some((o) => o.key === undoNow.key))
      ? undoNow
      : null,
  ].filter((f) => f !== null);

  return {
    unsaved: failures.filter((f) => !f.lost).length,
    unsure: failures.filter((f) => f.lost).length,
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
        meal.add === null || building?.mealKey === meal.key || failedNow?.mealKey === meal.key
          ? null
          : meal.add.letter,
      held: building !== null || outdated,
      building: building?.mealKey === meal.key ? building : null,
      failed:
        failedNow?.mealKey === meal.key && failedNow.letter === meal.add?.letter ? failedNow : null,
      undo:
        undoNow?.mealKey === meal.key && meal.options.some((o) => o.key === undoNow.key)
          ? undoNow
          : null,
    }),
    edited: () => setUndo(null),
    replaced: () => {
      setBuilding(null);
      setFailed(null);
      setUndo(null);
    },
    confirmed: (own: OwnChange) => setAsk((a) => ({ ...a, shown: own(a.shown) })),
    hide: () => {
      focusAt.current = null;
      setChoice((c) => ({ ...c, open: false }));
      setFailed((f) => (f?.isAway === true ? f : null));
      setUndo((u) => (u?.isAway === true ? u : null));
      setAsk((a) => (a.busy || a.isAway ? a : { ...a, open: false }));
    },
    show: (mealKey: string) => {
      if (building !== null || outdated) return;
      setUndo(null);
      notify('');
      setChoice({ open: true, mealKey });
    },
    again: (mealKey: string) => {
      if (failedNow?.lost !== true) {
        void plan(mealKey);
        return;
      }
      setFailed(null);
      focusAt.current = `[data-add="${mealKey}"]`;
      refetch();
    },
    self: (mealKey: string) => {
      const add = mealOf(mealKey)?.add ?? null;
      if (add === null) return;
      setFailed(null);
      setUndo(null);
      build(add);
    },
    undo: async () => {
      if (undoNow === null || undoNow.busy || undoNow.lost) return;
      const { planId, mealKey, key, foods, letter, before } = undoNow;
      const meal = mealOf(mealKey);
      const option = meal?.options.find((o) => o.key === key)?.sheet.edit ?? null;
      if (meal === null || option === null) return;
      if (outdated || idsOf(shownOption(items, option)) !== foods) {
        setUndo(null);
        notify(PLAN_MOVED);
        return;
      }
      setUndo({ ...undoNow, busy: true, error: '' });
      try {
        await patch.mutateAsync({
          planId,
          ops: [
            {
              op: 'remove-option',
              mealIndex: option.mealIndex,
              option: option.option,
              shown: shownOption(items, option),
            },
          ],
        });
        choose(mealKey, before);
        setUndo(null);
        focusAt.current = `[data-add="${mealKey}"]`;
        say(`Option ${letter} removed. ${meal.name} has ${optionCount(meal.options.length - 1)}.`);
      } catch (cause) {
        const failure = refused('undo-option', cause, planId);
        if (failure.moved) notify(PLAN_MOVED);
        setUndo(
          failure.moved
            ? null
            : {
                ...undoNow,
                busy: false,
                error: failure.line,
                lost: failure.lost,
                isAway: !isShown.current,
              },
        );
      }
    },
    remove: {
      ...ask,
      show: (key: string) => {
        const meal = meals.find((m) => m.options.some((o) => o.key === key));
        const option = meal?.options.find((o) => o.key === key);
        const edit = option?.sheet.edit ?? null;
        if (meal === undefined || edit === null || meal.options.length < 2 || planId === null)
          return;
        notify('');
        setAsk({
          ...NOT_ASKED,
          open: true,
          planId,
          mealKey: meal.key,
          key,
          shown: shownOption(items, edit),
          ...removeWords(meal, key),
        });
      },
      keep: () => {
        if (!ask.busy) setAsk((a) => ({ ...a, open: false }));
      },
      act: async () => {
        if (ask.busy) return;
        if (ask.moved) {
          focusAt.current = `[data-meal="${ask.mealKey}"] :is([aria-pressed="true"],.op)`;
          setAsk((a) => ({ ...a, open: false }));
          leave();
          return;
        }
        const meal = mealOf(ask.mealKey);
        const at = meal?.options.findIndex((o) => o.key === ask.key) ?? -1;
        const option = meal?.options[at]?.sheet.edit ?? null;
        if (
          meal === null ||
          option === null ||
          outdated ||
          ask.planId !== planId ||
          idsOf(shownOption(items, option)) !== idsOf(ask.shown)
        ) {
          setAsk((a) => ({ ...a, moved: true, error: PLAN_MOVED, failure: null }));
          return;
        }
        setAsk((a) => ({ ...a, busy: true }));
        try {
          await patch.mutateAsync({
            planId: ask.planId,
            ops: [
              {
                op: 'remove-option',
                mealIndex: option.mealIndex,
                option: option.option,
                shown: ask.shown,
              },
            ],
          });
          const next = meal.options[Math.min(at, meal.options.length - 2)];
          if (next !== undefined) choose(meal.key, next.key);
          setUndo(null);
          focusAt.current = `[data-meal="${meal.key}"] :is([aria-pressed="true"],.op)`;
          setAsk((a) => ({ ...a, open: false, busy: false }));
          leave();
          say(ask.removed);
        } catch (cause) {
          const failure = refused('remove-option', cause, ask.planId);
          setAsk((a) => ({
            ...a,
            busy: false,
            error: failure.moved ? failure.line : '',
            failure: failure.moved
              ? null
              : {
                  words: failure.line,
                  isUnsure: failure.lost,
                  attempt: (a.failure?.attempt ?? 0) + 1,
                },
            moved: failure.moved || failure.lost,
            isAway: !isShown.current,
          }));
        }
      },
    },
  };
};

export type PlanDeckOptionsModel = ReturnType<typeof usePlanDeckOptions>;
export type PlanDeckMealWork = ReturnType<PlanDeckOptionsModel['workOf']>;
