'use client';

import { useEffect, useState } from 'react';
import type { ClientDetail, PlanVersion } from '@gymos/contracts';
import { useDiscardPlan, usePatchPlan } from '../../api';
import { discardWords, draftSaveFailure, PLAN_MOVED, renameWords } from './plan-deck-draft';
import { generateHolds } from './plan-deck-view';

export const usePlanDeckDraft = ({
  clientId,
  planId,
  plan,
  plans,
  refetching,
  say,
  reload,
}: {
  clientId: string;
  planId: string | null;
  plan: PlanVersion | null;
  plans: ClientDetail['plans'];
  refetching: boolean;
  say: (text: string) => void;
  reload: () => void;
}) => {
  const patch = usePatchPlan(planId ?? '', clientId);
  const discard = useDiscardPlan(planId ?? '', clientId);
  const [rename, setRename] = useState({ open: false, value: '', version: 0, error: '' });
  const [ask, setAsk] = useState({ open: false, title: '', line: '', error: '' });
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

  const failed = (operation: 'rename' | 'discard', cause: unknown): string | null => {
    console.error(`[plan.${operation}] failed`, { clientId, planId, cause });
    const failure = draftSaveFailure(cause);
    if (failure.kind === 'failed') return failure.line;
    reload();
    say(PLAN_MOVED);
    return null;
  };

  return {
    rename: {
      ...rename,
      saving: patch.isPending,
      show: () => {
        if (plan === null) return;
        setRename({ open: true, value: plan.title ?? '', version: plan.version, error: '' });
      },
      close: () => {
        if (!patch.isPending) setRename((r) => ({ ...r, open: false }));
      },
      set: (value: string) => setRename((r) => ({ ...r, value, error: '' })),
      save: () => {
        if (patch.isPending || plan === null) return;
        const title = rename.value.trim();
        if (title === (plan.title ?? '')) {
          setRename((r) => ({ ...r, open: false }));
          return;
        }
        setRename((r) => ({ ...r, error: '' }));
        patch.mutate([{ op: 'set-title', title }], {
          onSuccess: () => {
            setRename((r) => ({ ...r, open: false }));
            say(renameWords(title));
          },
          onError: (cause) => {
            const line = failed('rename', cause);
            setRename((r) => ({ ...r, open: line !== null, error: line ?? '' }));
          },
        });
      },
    },
    discard: {
      ...ask,
      busy: discarding,
      show: () => {
        if (plan === null) return;
        setAsk({ open: true, error: '', ...discardWords(plan.version, plans) });
      },
      keep: () => {
        if (!discarding) setAsk((a) => ({ ...a, open: false }));
      },
      act: () => {
        if (discarding) return;
        setAsk((a) => ({ ...a, error: '' }));
        discard.mutate(undefined, {
          onError: (cause) => {
            const line = failed('discard', cause);
            setAsk((a) => ({ ...a, open: line !== null, error: line ?? '' }));
          },
        });
      },
    },
  };
};

export type PlanDeckDraftModel = ReturnType<typeof usePlanDeckDraft>;
