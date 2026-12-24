'use client';

import { useEffect, useRef, useState } from 'react';
import type { PlanVersion, PlanWithItems, ShownPortion } from '@gymos/contracts';
import { usePlanSaving, useReplaceMeals } from '../../api';
import { newMealsFailure, unanswered } from './plan-deck-draft';
import { shownPortions } from './plan-deck-shown';

type Target = Pick<PlanVersion, 'generationId'> & {
  planId: string;
  shown: ShownPortion[];
};

export const usePlanDeckNewMeals = ({
  clientId,
  read,
  notify,
  reload,
  replaced,
}: {
  clientId: string;
  read: PlanWithItems | null;
  notify: (text: string) => void;
  reload: () => void;
  replaced: () => void;
}) => {
  const replace = useReplaceMeals(clientId);
  const saving = usePlanSaving(clientId);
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
    const { id, generationId } = read.plan;
    if (id === unsure.planId && generationId === unsure.generationId) return;
    setUnsure(null);
    if (id === unsure.planId) replaced();
  }, [unsure, read]);

  const wasSaving = useRef(false);
  useEffect(() => {
    const ended = wasSaving.current && !saving;
    wasSaving.current = open && saving;
    if (!ended || !open || read === null) return;
    setTarget((t) => (t?.planId === read.plan.id ? { ...t, shown: shownPortions(read.items) } : t));
  }, [open, saving]);

  return {
    open,
    busy: replace.isPending,
    waits: open && saving,
    gate: failure?.kind === 'gate' ? failure.line : null,
    show: ({ plan: { id, generationId }, items }: PlanWithItems) => {
      setTarget({ planId: id, generationId, shown: shownPortions(items) });
      setOpen(true);
    },
    keep: () => {
      setOpen(false);
      if (failure !== null) replace.reset();
    },
    act: (reason?: string) => {
      if (replace.isPending || target === null || (open && saving)) return;
      setOpen(false);
      setUnsure(null);
      notify('');
      replace.mutate({ ...target, ...(reason === undefined ? {} : { reason }) });
    },
  };
};
