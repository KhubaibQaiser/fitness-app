'use client';

import { onlineManager } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import type { ClientDetail, PlanVersion } from '@gymos/contracts';
import { useDiscardPlan, useEditPlan } from '../../api';
import type { GdFailure } from '../../glass-deck/gd-failure-line/gd-failure-line-types';
import { mayBeSaved } from '../task-form/task-form-unanswered';
import {
  discardWords,
  draftSaveFailure,
  PLAN_MOVED,
  RENAME_UNSURE,
  renameWords,
} from './plan-deck-draft';
import { generateHolds } from './plan-deck-view';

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
const NO_ASK = { open: false, planId: '', title: '', line: '', error: '', moved: false };

export const usePlanDeckDraft = ({
  clientId,
  plan,
  plans,
  refetching,
  say,
  reload,
}: {
  clientId: string;
  plan: PlanVersion | null;
  plans: ClientDetail['plans'];
  refetching: boolean;
  say: (text: string) => void;
  reload: () => void;
}) => {
  const patch = useEditPlan(clientId);
  const discard = useDiscardPlan(clientId);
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

  const failed = (operation: 'rename' | 'discard', planId: string, cause: unknown) => {
    console.error(`[plan.${operation}] failed`, { clientId, planId, cause });
    const failure = draftSaveFailure(cause);
    if (failure.kind === 'failed') return { error: failure.line, moved: false };
    reload();
    return { error: PLAN_MOVED, moved: true };
  };

  return {
    rename: {
      ...rename,
      saving: patch.isPending,
      show: () => {
        if (plan === null) return;
        const was = plan.title ?? '';
        setRename({
          ...NO_RENAME,
          open: true,
          planId: plan.id,
          was,
          value: was,
          version: plan.version,
        });
      },
      close: () => {
        if (patch.isPending) return;
        setRename((r) => ({ ...r, open: false }));
        if (rename.mayHaveChanged) reload();
      },
      set: (value: string) => setRename((r) => ({ ...r, value, error: '', failure: null })),
      save: () => {
        if (patch.isPending) return;
        const { planId } = rename;
        const title = rename.value.trim();
        if (rename.moved || (title === rename.was && !rename.mayHaveChanged)) {
          setRename((r) => ({ ...r, open: false }));
          return;
        }
        const canHaveArrived = rename.failure?.isUnsure === true || onlineManager.isOnline();
        patch.mutate(
          { planId, ops: [{ op: 'set-title', title }] },
          {
            onSuccess: () => {
              setRename((r) => ({ ...r, open: false }));
              say(renameWords(title));
            },
            onError: (cause) => {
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
            },
          },
        );
      },
    },
    discard: {
      ...ask,
      busy: discarding,
      show: () => {
        if (plan === null) return;
        setAsk({ ...NO_ASK, open: true, planId: plan.id, ...discardWords(plan, plans) });
      },
      keep: () => {
        if (!discarding) setAsk((a) => ({ ...a, open: false }));
      },
      act: () => {
        if (discarding) return;
        if (ask.moved) {
          setAsk((a) => ({ ...a, open: false }));
          return;
        }
        const { planId } = ask;
        setAsk((a) => ({ ...a, error: '' }));
        discard.mutate(planId, {
          onError: (cause) => {
            const failure = failed('discard', planId, cause);
            setAsk((a) => ({ ...a, ...failure }));
          },
        });
      },
    },
  };
};

export type PlanDeckDraftModel = ReturnType<typeof usePlanDeckDraft>;
