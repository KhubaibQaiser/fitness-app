'use client';

import { useEffect, useRef, useState } from 'react';
import type { PlanSummary, PlanWithItems } from '@gymos/contracts';
import { usePlanSaving, usePublishPlan } from '../../api';
import { PLAN_MOVED, unanswered } from './plan-deck-draft';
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
  plans,
  reading,
  checking,
  unsaved,
  unsure,
  say,
  notify,
  reload,
  landed,
}: {
  clientId: string;
  planId: string | null;
  plan: PlanWithItems | null;
  review: PlanReview | null;
  plans: readonly PlanSummary[];
  reading: boolean;
  checking: boolean;
  unsaved: number;
  unsure: number;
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
  const sending = useRef(false);
  const lost = useRef<string | null>(null);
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

  const isLive = [...plans, ...(plan === null ? [] : [plan.plan])].some(
    (p) => p.id === openedOn && p.status === 'PUBLISHED',
  );
  useEffect(() => {
    if (!open || publish.isPending) return;
    const words = lost.current;
    if (words !== null && isLive) {
      lost.current = null;
      setOpen(false);
      setError('');
      say(words);
      if (planId === openedOn) landed();
      return;
    }
    if (reading || review !== null) return;
    setOpen(false);
    setError('');
    if (plan !== null) notify(PLAN_MOVED);
  }, [open, publish.isPending, isLive, reading, review, plan, planId, openedOn]);

  return {
    review,
    open: open && review !== null,
    error,
    unsaved,
    unsure,
    ticks,
    ready,
    waiting,
    busy: publish.isPending,
    show: () => {
      sending.current = false;
      lost.current = null;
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
      if (review?.blocked !== null || publish.isPending || sending.current || waiting) return;
      if (planId === null || planId !== openedOn) {
        moved();
        return;
      }
      if (!ready) {
        say('Tick the boxes to publish.');
        return;
      }
      setError('');
      sending.current = true;
      publish.mutate(
        { planId, reviewed: true, ...(review.outside === null ? {} : { acknowledgeDrift: true }) },
        {
          onSuccess: () => {
            setOpen(false);
            say(review.published);
            landed();
          },
          onError: (cause) => {
            sending.current = false;
            lost.current = unanswered(cause) ? review.published : null;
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
