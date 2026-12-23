'use client';

import { useState } from 'react';
import type { PlanWithItems } from '@gymos/contracts';
import { usePlanSaving, usePublishPlan } from '../../api';
import { PLAN_MOVED } from './plan-deck-draft';
import { publishFailure, type PlanReview } from './plan-deck-review';

const NO_TICKS: { of: PlanWithItems | null; outside: boolean; reviewed: boolean } = {
  of: null,
  outside: false,
  reviewed: false,
};

export const usePlanDeckPublish = ({
  clientId,
  planId,
  plan,
  review,
  checking,
  unsaved,
  say,
  notify,
  reload,
  landed,
}: {
  clientId: string;
  planId: string | null;
  plan: PlanWithItems | null;
  review: PlanReview | null;
  checking: boolean;
  unsaved: number;
  say: (text: string) => void;
  notify: (text: string) => void;
  reload: () => void;
  landed: () => void;
}) => {
  const publish = usePublishPlan(clientId);
  const saving = usePlanSaving(clientId);
  const [open, setOpen] = useState(false);
  const [openedOn, setOpenedOn] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [given, setGiven] = useState(NO_TICKS);
  const ticks = given.of === plan ? given : NO_TICKS;
  const tick = (box: 'outside' | 'reviewed') => (on: boolean) => {
    if (!publish.isPending) setGiven({ ...ticks, of: plan, [box]: on });
  };
  const waiting = open && !publish.isPending && (saving || checking);
  const ready = ticks.reviewed && (ticks.outside || review?.outside == null);

  const moved = () => {
    setOpen(false);
    notify(PLAN_MOVED);
    reload();
  };

  return {
    review,
    open: open && review !== null,
    error,
    unsaved,
    ticks,
    ready,
    waiting,
    busy: publish.isPending,
    show: () => {
      setError('');
      setGiven(NO_TICKS);
      setOpenedOn(planId);
      notify('');
      setOpen(true);
    },
    close: () => {
      if (!publish.isPending) setOpen(false);
    },
    tickOutside: tick('outside'),
    tickReviewed: tick('reviewed'),
    act: () => {
      if (review?.blocked !== null || publish.isPending || waiting) return;
      if (planId === null || planId !== openedOn) {
        moved();
        return;
      }
      if (!ready) {
        say('Tick the boxes to publish.');
        return;
      }
      setError('');
      publish.mutate(
        { planId, reviewed: true, ...(review.outside === null ? {} : { acknowledgeDrift: true }) },
        {
          onSuccess: () => {
            setOpen(false);
            say(review.published);
            landed();
          },
          onError: (cause) => {
            console.error('[plan.publish] failed', { clientId, planId, cause });
            const failure = publishFailure(cause);
            if (failure.kind === 'moved') {
              moved();
              return;
            }
            setError(failure.line);
            if (!failure.reread) return;
            setGiven(NO_TICKS);
            reload();
          },
        },
      );
    },
  };
};

export type PlanDeckPublishModel = ReturnType<typeof usePlanDeckPublish>;
