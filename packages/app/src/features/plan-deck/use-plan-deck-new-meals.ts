'use client';

import { useEffect, useRef, useState } from 'react';
import type { PlanVersion, PlanWithItems, ShownPortion } from '@gymos/contracts';
import { usePlanSaving, useReplaceMeals } from '../../api';
import { newMealsFailure, unanswered } from './plan-deck-draft';
import { planFailedSaves } from './plan-deck-failed-saves';
import { shownPortions } from './plan-deck-shown';

type Target = Pick<PlanVersion, 'generationId'> & {
  planId: string;
  shown: ShownPortion[];
};

export const usePlanDeckNewMeals = ({
  clientId,
  read,
  drawn,
  notify,
  reload,
  replaced,
}: {
  clientId: string;
  read: PlanWithItems | null;
  drawn: PlanWithItems | null;
  notify: (text: string) => void;
  reload: () => void;
  replaced: () => void;
}) => {
  const replace = useReplaceMeals(clientId, planFailedSaves(clientId).newMeals);
  const saving = usePlanSaving(clientId);
  const behind = drawn !== read;
  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState<Target | null>(null);
  const [unsure, setUnsure] = useState<Target | null>(null);
  const waits = open && (saving || behind);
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
    if (!open || saving) {
      wasSaving.current = open;
      return;
    }
    if (!wasSaving.current || behind || drawn === null) return;
    wasSaving.current = false;
    setTarget((t) =>
      t?.planId === drawn.plan.id ? { ...t, shown: shownPortions(drawn.items) } : t,
    );
  }, [open, saving, behind]);

  return {
    open,
    busy: replace.isPending,
    waits,
    gate: failure?.kind === 'gate' ? failure.line : null,
    show: ({ plan: { id, generationId }, items }: PlanWithItems) => {
      setTarget({ planId: id, generationId, shown: shownPortions(items) });
      wasSaving.current = behind;
      setOpen(true);
    },
    keep: () => {
      setOpen(false);
      if (failure !== null) replace.reset();
    },
    act: (reason?: string) => {
      if (replace.isPending || target === null || waits) return;
      setOpen(false);
      setUnsure(null);
      notify('');
      replace.mutate({ ...target, ...(reason === undefined ? {} : { reason }) });
    },
  };
};
