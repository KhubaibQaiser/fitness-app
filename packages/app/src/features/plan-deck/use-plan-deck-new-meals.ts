'use client';

import { useEffect, useState } from 'react';
import type { PlanVersion } from '@gymos/contracts';
import { useReplaceMeals } from '../../api';
import { newMealsFailure, unanswered } from './plan-deck-draft';

type Target = Pick<PlanVersion, 'generationId'> & { planId: string };

export const usePlanDeckNewMeals = ({
  clientId,
  read,
  notify,
  reload,
  replaced,
}: {
  clientId: string;
  read: PlanVersion | null;
  notify: (text: string) => void;
  reload: () => void;
  replaced: () => void;
}) => {
  const replace = useReplaceMeals(clientId);
  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState<Target | null>(null);
  const [unsure, setUnsure] = useState<Target | null>(null);
  const failure = replace.error === null ? null : newMealsFailure(replace.error);

  useEffect(() => {
    if (replace.isSuccess) {
      replace.reset();
      replaced();
      return;
    }
    if (failure?.kind !== 'failed') return;
    const cause = replace.error;
    console.error('[plan.replace-meals] failed', { clientId, planId: target?.planId, cause });
    replace.reset();
    notify(failure.line);
    if (!failure.reread) return;
    if (unanswered(cause)) setUnsure(target);
    reload();
  }, [replace.isSuccess, replace.error]);

  useEffect(() => {
    if (unsure === null || read === null) return;
    if (read.id === unsure.planId && read.generationId === unsure.generationId) return;
    setUnsure(null);
    if (read.id === unsure.planId) replaced();
  }, [unsure, read]);

  return {
    open,
    busy: replace.isPending,
    gate: failure?.kind === 'gate' ? failure.line : null,
    show: ({ id, generationId }: PlanVersion) => {
      setTarget({ planId: id, generationId });
      setOpen(true);
    },
    keep: () => {
      setOpen(false);
      if (failure !== null) replace.reset();
    },
    act: (reason?: string) => {
      if (replace.isPending || target === null) return;
      setOpen(false);
      setUnsure(null);
      notify('');
      replace.mutate({ ...target, ...(reason === undefined ? {} : { reason }) });
    },
  };
};
