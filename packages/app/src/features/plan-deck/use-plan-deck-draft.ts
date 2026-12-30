'use client';

import { onlineManager } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import type { ClientDetail, PlanVersion } from '@gymos/contracts';
import { useDiscardPlan, useEditPlan, useMe } from '../../api';
import type { GdFailure } from '../../glass-deck/gd-failure-line/gd-failure-line-types';
import { createKeptValues, type KeptPlace } from '../shell/kept-values';
import { mayBeSaved } from '../task-form/task-form-unanswered';
import {
  discardWords,
  draftSaveFailure,
  PLAN_MOVED,
  RENAME_UNSURE,
  renameWords,
} from './plan-deck-draft';
import { planFailedSaves } from './plan-deck-failed-saves';
import { goesWithTheDraft } from './plan-deck-save-words';
import { generateHolds } from './plan-deck-view';
import { usePlanDeckShown } from './use-plan-deck-shown';

type PlanName = { title: string; was: string };
type KeptName = { at: KeptPlace; typed: PlanName };
const planNames = createKeptValues<PlanName>();

type Rename = {
  open: boolean;
  planId: string;
  was: string;
  value: string;
  version: number;
  error: string;
  failure: GdFailure | null;
  moved: boolean;
  mayHaveChanged: boolean;
};
const NO_RENAME: Rename = {
  open: false,
  planId: '',
  was: '',
  value: '',
  version: 0,
  error: '',
  failure: null,
  moved: false,
  mayHaveChanged: false,
};
type Ask = {
  open: boolean;
  planId: string;
  title: string;
  line: string;
  error: string;
  failure: GdFailure | null;
  moved: boolean;
};
const NO_ASK: Ask = {
  open: false,
  planId: '',
  title: '',
  line: '',
  error: '',
  failure: null,
  moved: false,
};

export const usePlanDeckDraft = ({
  clientId,
  plan,
  plans,
  refetching,
  unsaved,
  discarded,
  say,
  reload,
}: {
  clientId: string;
  plan: PlanVersion | null;
  plans: ClientDetail['plans'];
  refetching: boolean;
  unsaved: number;
  discarded: () => void;
  say: (text: string) => void;
  reload: () => void;
}) => {
  const saves = planFailedSaves(clientId);
  const patch = useEditPlan(clientId, saves.planName);
  const discard = useDiscardPlan(clientId, saves.discard);
  const coachId = useMe().data?.userId;
  const isShown = usePlanDeckShown();
  const keptName = useRef<KeptName | null>(null);
  const [rename, setRename] = useState(NO_RENAME);
  const [ask, setAsk] = useState(NO_ASK);
  const discarding = generateHolds({
    pending: discard.isPending,
    succeeded: discard.isSuccess,
    refetching,
  });

  useEffect(() => {
    if (!discard.isSuccess || discarding) return;
    discard.reset();
    setAsk((a) => ({ ...a, open: false }));
    say('Draft discarded.');
  }, [discard, discarding]);

  const nameAt = (planId: string): KeptPlace | null =>
    coachId === undefined
      ? null
      : { coachId, place: `${saves.planName.place.href}/${planId}/name` };

  const failed = (operation: 'rename' | 'discard', planId: string, cause: unknown) => {
    console.error(`[plan.${operation}] failed`, { clientId, planId, cause });
    const failure = draftSaveFailure(cause);
    if (failure.kind === 'failed') return { error: failure.line, moved: false };
    reload();
    return { error: PLAN_MOVED, moved: true };
  };

  const forgetName = () => {
    const kept = keptName.current;
    if (kept !== null) planNames.forget(kept.at, kept.typed);
    keptName.current = null;
  };

  const saveName = async () => {
    if (patch.isPending) return;
    const { planId } = rename;
    const title = rename.value.trim();
    if (rename.moved || (title === rename.was && !rename.mayHaveChanged)) {
      forgetName();
      setRename((r) => ({ ...r, open: false }));
      return;
    }
    const canHaveArrived = rename.failure?.isUnsure === true || onlineManager.isOnline();
    const at = nameAt(planId);
    const kept = at === null ? null : { at, typed: { title, was: rename.was } };
    if (kept !== null) planNames.keep(kept.at, kept.typed);
    keptName.current = kept;
    const onSaved = () => {
      if (kept !== null) planNames.forget(kept.at, kept.typed);
      setRename((r) => {
        if (r.planId !== planId) return r;
        const isSame = r.value.trim() === title;
        return { ...r, open: r.open && !isSame, was: title, failure: null };
      });
    };
    try {
      await patch.mutateAsync({ planId, ops: [{ op: 'set-title', title }], onSaved });
      if (isShown.current) say(renameWords(title));
    } catch (cause) {
      const failure = failed('rename', planId, cause);
      const isUnsure = mayBeSaved(cause, canHaveArrived);
      setRename((r) =>
        failure.moved
          ? { ...r, ...failure, failure: null }
          : {
              ...r,
              mayHaveChanged: r.mayHaveChanged || isUnsure,
              failure: {
                words: isUnsure ? RENAME_UNSURE : failure.error,
                isUnsure,
                attempt: (r.failure?.attempt ?? 0) + 1,
              },
            },
      );
    }
  };

  const discardDraft = async () => {
    if (discarding) return;
    if (ask.moved) {
      setAsk((a) => ({ ...a, open: false }));
      return;
    }
    const { planId } = ask;
    const canHaveArrived = ask.failure?.isUnsure === true || onlineManager.isOnline();
    try {
      await discard.mutateAsync(planId);
      discarded();
    } catch (cause) {
      const failure = failed('discard', planId, cause);
      setAsk((a) =>
        failure.moved
          ? { ...a, ...failure, failure: null }
          : {
              ...a,
              failure: {
                words: failure.error,
                isUnsure: mayBeSaved(cause, canHaveArrived),
                attempt: (a.failure?.attempt ?? 0) + 1,
              },
            },
      );
    }
  };

  return {
    rename: {
      ...rename,
      saving: patch.isPending,
      show: () => {
        if (plan === null) return;
        const was = plan.title ?? '';
        const at = nameAt(plan.id);
        const kept = at === null ? undefined : planNames.read(at);
        const typed = kept?.was === was ? kept : undefined;
        setRename({
          ...NO_RENAME,
          open: true,
          planId: plan.id,
          was,
          value: typed?.title ?? was,
          version: plan.version,
        });
        keptName.current = at === null || typed === undefined ? null : { at, typed };
      },
      close: () => {
        if (patch.isPending) return;
        forgetName();
        setRename((r) => ({ ...r, open: false }));
        if (rename.mayHaveChanged) reload();
      },
      set: (value: string) => setRename((r) => ({ ...r, value, error: '', failure: null })),
      save: () => void saveName(),
    },
    discard: {
      ...ask,
      open: ask.open && (ask.moved || discarding || plans.some((p) => p.id === ask.planId)),
      busy: discarding,
      show: () => {
        if (plan === null) return;
        const { title, line } = discardWords(plan, plans);
        setAsk({
          ...NO_ASK,
          open: true,
          planId: plan.id,
          title,
          line: unsaved === 0 ? line : `${line} ${goesWithTheDraft(unsaved)}`,
        });
      },
      keep: () => {
        if (!discarding) setAsk((a) => ({ ...a, open: false }));
      },
      act: () => void discardDraft(),
    },
  };
};

export type PlanDeckDraftModel = ReturnType<typeof usePlanDeckDraft>;
