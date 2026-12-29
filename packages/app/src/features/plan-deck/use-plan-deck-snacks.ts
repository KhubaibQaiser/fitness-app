'use client';

import { onlineManager } from '@tanstack/react-query';
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import type { PlanItem, PlanWithItems } from '@gymos/contracts';
import { useAddSnack, useRemoveSnack } from '../../api';
import type { GdFailure } from '../../glass-deck/gd-failure-line/gd-failure-line-types';
import { PLAN_MOVED } from './plan-deck-draft';
import { planFailedSaves } from './plan-deck-failed-saves';
import { needsReason, reasonLine } from './plan-deck-reason';
import { shownPortions } from './plan-deck-shown';
import {
  addedWords,
  addFailure,
  countToAddTo,
  countToRemoveFrom,
  keptLine,
  removedWords,
  removeFailure,
  removeQuestion,
  snackAbout,
} from './plan-deck-snacks';
import { usePlanDeckFocus } from './use-plan-deck-focus';
import {
  isMealCountAt,
  type MealCountAt,
  type PlanDeckMealCountModel,
} from './use-plan-deck-meal-count';
import { usePlanDeckReasonSheet } from './use-plan-deck-reason-sheet';
import type { PlanDeckSaveModel } from './use-plan-deck-save';
import { usePlanDeckVisit } from './use-plan-deck-visit';

type Failed = MealCountAt & {
  title: string;
  line: string;
  isUnsure: boolean;
  reason: string | undefined;
};
type Landed = MealCountAt & { next: 3 | 4 | 5; words: string; kept: number; focus: string };
type Asked = MealCountAt & {
  mealIndex: number;
  name: string;
  open: boolean;
  busy: boolean;
  failure: GdFailure | null;
};
type Kept = { items: readonly PlanItem[]; text: string };

const ADD_BUTTON = '[data-add-snack]';
const foodsOf = (mealIndex: number) =>
  `[data-meal="${mealIndex}"] :is([aria-pressed="true"],.op,.fail5 button)`;

export const usePlanDeckSnacks = ({
  clientId,
  plan,
  mealCount: { change, setChange },
  save,
  outdated,
  isBuilding,
  page,
  covered,
  say,
  notify,
  refetch,
  replaced,
}: {
  clientId: string;
  plan: PlanWithItems | null;
  mealCount: PlanDeckMealCountModel;
  save: PlanDeckSaveModel;
  outdated: boolean;
  isBuilding: boolean;
  page: RefObject<HTMLElement | null>;
  covered: () => boolean;
  say: (text: string) => void;
  notify: (text: string) => void;
  refetch: () => void;
  replaced: () => void;
}) => {
  const saves = planFailedSaves(clientId);
  const addSnack = useAddSnack(clientId, saves.addSnack);
  const removeSnack = useRemoveSnack(clientId, saves.removeSnack);
  const [failed, setFailed] = useState<Failed | null>(null);
  const [asked, setAsked] = useState<Asked | null>(null);
  const [landed, setLanded] = useState<Landed | null>(null);
  const [kept, setKept] = useState<Kept | null>(null);
  const focusAt = usePlanDeckFocus(page, covered, ADD_BUTTON);
  const visit = usePlanDeckVisit();

  const version = plan?.plan ?? null;
  const newStarts = useRef(0);
  const lastShown = useRef(version?.id);
  useLayoutEffect(() => {
    if (version !== null) lastShown.current = version.id;
  }, [version?.id]);
  const isHere = (at: MealCountAt | null): boolean => isMealCountAt(at, plan);
  const isMaking = change?.kind === 'add';
  const failedNow = isHere(failed) ? failed : null;
  const askedNow = isHere(asked) ? asked : null;
  const from = version === null ? null : countToAddTo(version);

  const shut = () => setAsked((a) => (a === null ? null : { ...a, open: false, busy: false }));
  const moved = (wasUnsure: boolean) => {
    refetch();
    if (!wasUnsure) notify(PLAN_MOVED);
  };

  useEffect(() => {
    if (landed === null || plan === null || outdated || isHere(landed)) return;
    setLanded(null);
    setChange(null);
    shut();
    if (plan.plan.id !== landed.planId || plan.plan.mealCount !== landed.next) return;
    replaced();
    const text = keptLine(landed.kept);
    setKept(text === null ? null : { items: plan.items, text });
    focusAt.current = landed.focus;
    say(landed.words);
  }, [landed, plan, outdated]);

  const add = async (given?: string) => {
    if (version === null || from === null || change !== null) return;
    if (outdated) {
      notify(PLAN_MOVED);
      return;
    }
    if (save.isSaving || save.isReading) return;
    const reason = given ?? failedNow?.reason;
    const wasUnsure = failedNow?.isUnsure === true;
    const at = { planId: version.id, mealCount: from };
    const isSameVisit = visit();
    const startedAt = newStarts.current;
    const saved = await save.first();
    if (saved === null) return;
    setFailed(null);
    setKept(null);
    notify('');
    setChange({ ...at, kind: 'add' });
    focusAt.current = '.sn-c .stage-l';
    const canHaveArrived = wasUnsure || onlineManager.isOnline();
    try {
      const made = await addSnack.mutateAsync({
        ...at,
        shown: shownPortions(saved.items),
        ...(reason === undefined ? {} : { reason }),
      });
      const next = from === 3 ? 4 : 5;
      const left = made.notResized.length;
      setLanded({
        ...at,
        next,
        words: addedWords({ mealCount: next, isEmpty: made.snack.empty, kept: left }),
        kept: left,
        focus: foodsOf(made.snack.mealIndex),
      });
    } catch (cause) {
      setChange(null);
      const isLeft = startedAt !== newStarts.current || lastShown.current !== at.planId;
      if (needsReason(cause)) {
        if (isLeft || !isSameVisit()) return;
        reasonSheet.ask(null, {
          line: reasonLine('A snack is not added', cause.detail),
          actLabel: 'Override and add',
        });
        return;
      }
      console.error('[plan.add-snack] failed', { clientId, planId: at.planId, cause });
      if (isLeft) return;
      const failure = addFailure(cause, canHaveArrived);
      if (failure.kind === 'moved') {
        moved(wasUnsure);
        focusAt.current = ADD_BUTTON;
        return;
      }
      const { title, line, isUnsure } = failure;
      setFailed({ ...at, title, line, isUnsure, reason: isSameVisit() ? reason : undefined });
      focusAt.current = '.sn-c .fail5 button';
      if (isUnsure) refetch();
    }
  };
  const reasonSheet = usePlanDeckReasonSheet<null>((_target, reason) => void add(reason));

  const remove = async () => {
    if (askedNow === null || askedNow.busy) return;
    const { planId, mealCount, mealIndex, name, failure: last } = askedNow;
    setAsked({ ...askedNow, busy: true });
    const startedAt = newStarts.current;
    const saved = await save.first();
    if (saved === null) {
      shut();
      return;
    }
    setFailed(null);
    setKept(null);
    notify('');
    setChange({ planId, mealCount, kind: 'remove' });
    const wasUnsure = last?.isUnsure === true;
    const canHaveArrived = wasUnsure || onlineManager.isOnline();
    try {
      const made = await removeSnack.mutateAsync({
        planId,
        mealCount,
        mealIndex,
        shown: shownPortions(saved.items),
      });
      const left = made.notResized.length;
      setLanded({
        planId,
        mealCount,
        next: mealCount === 5 ? 4 : 3,
        words: removedWords(name, left),
        kept: left,
        focus: ADD_BUTTON,
      });
    } catch (cause) {
      setChange(null);
      console.error('[plan.remove-snack] failed', { clientId, planId, cause });
      if (startedAt !== newStarts.current || lastShown.current !== planId) {
        shut();
        return;
      }
      const failure = removeFailure(cause, canHaveArrived);
      if (failure.kind === 'moved') {
        shut();
        moved(wasUnsure);
        return;
      }
      setAsked((a) =>
        a === null
          ? null
          : {
              ...a,
              busy: false,
              failure: {
                words: failure.words,
                isUnsure: failure.isUnsure,
                attempt: (last?.attempt ?? 0) + 1,
              },
            },
      );
      if (failure.isUnsure) refetch();
    }
  };

  const isWaiting = change !== null || isBuilding || outdated || save.isSaving || save.isReading;

  return {
    isHeld: isMaking,
    isWaiting,
    canAdd: from !== null && !isMaking && failedNow === null,
    canRemove: version !== null && countToRemoveFrom(version) !== null,
    card:
      isMaking && version !== null && from !== null
        ? { kind: 'making' as const, about: snackAbout(version.targets.kcal, from) }
        : failedNow !== null
          ? { kind: 'failed' as const, title: failedNow.title, line: failedNow.line }
          : null,
    line:
      kept !== null && kept.items === plan?.items && save.count === 0
        ? { text: kept.text, warn: true }
        : null,
    add: () => {
      if (!isWaiting) void add();
    },
    again: () => void add(),
    reason: {
      ...reasonSheet,
      close: () => {
        reasonSheet.close();
        focusAt.current = ADD_BUTTON;
      },
    },
    remove: {
      open: askedNow?.open === true,
      title: asked === null ? '' : `${removeQuestion(asked.name)}?`,
      busy: askedNow?.busy === true,
      failure: asked?.failure ?? null,
      show: ({ mealIndex, name }: { mealIndex: number; name: string }) => {
        const mealCount = version === null ? null : countToRemoveFrom(version);
        if (version === null || mealCount === null || isWaiting) return;
        notify('');
        setAsked({
          planId: version.id,
          mealCount,
          mealIndex,
          name,
          open: true,
          busy: false,
          failure: null,
        });
      },
      keep: () => {
        if (askedNow?.busy !== true) shut();
      },
      act: () => void remove(),
    },
    newStart: () => {
      newStarts.current += 1;
    },
    hide: () => {
      focusAt.current = null;
      setFailed(null);
      setKept(null);
      shut();
      reasonSheet.close();
    },
  };
};

export type PlanDeckSnacksModel = ReturnType<typeof usePlanDeckSnacks>;
