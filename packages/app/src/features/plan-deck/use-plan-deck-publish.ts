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
  stale,
  unsaved,
  unsure,
  say,
  notify,
  reload,
  landed,
  refused,
  sending: onSend,
}: {
  clientId: string;
  planId: string | null;
  plan: PlanWithItems | null;
  review: PlanReview | null;
  plans: readonly PlanSummary[];
  reading: boolean;
  checking: boolean;
  stale: boolean;
  unsaved: number;
  unsure: number;
  say: (text: string) => void;
  notify: (text: string) => void;
  reload: () => void;
  landed: () => void;
  refused: (planId: string) => void;
  sending: (planId: string) => void;
}) => {
  const publish = usePublishPlan(clientId);
  const saving = usePlanSaving(clientId);
  const [open, setOpen] = useState(false);
  const [openedOn, setOpenedOn] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [given, setGiven] = useState(NO_TICKS);
  const sending = useRef(false);
  const lost = useRef<{ id: string; words: string } | null>(null);
  const keep = useRef<HTMLButtonElement | null>(null);
  const offered = useRef(false);
  const ticks = given.of === plan ? given : NO_TICKS;
  const tick = (box: 'outside' | 'reviewed') => (on: boolean) => {
    if (!publish.isPending) setGiven({ ...ticks, of: plan, [box]: on });
  };
  const waiting = open && !publish.isPending && (saving || checking);
  const ready = !stale && ticks.reviewed && (ticks.outside || review?.outside == null);

  const moved = () => {
    setOpen(false);
    notify(PLAN_MOVED);
    reload();
  };

  const liveId =
    [...plans, ...(plan === null ? [] : [plan.plan])].find((p) => p.status === 'PUBLISHED')?.id ??
    null;
  useEffect(() => {
    if (publish.isPending) return;
    const sent = lost.current;
    if (sent !== null && sent.id === liveId) {
      lost.current = null;
      setOpen(false);
      setError('');
      say(sent.words);
      if (planId === sent.id) landed();
      return;
    }
    if (!open || reading || review !== null) return;
    setOpen(false);
    setError('');
    if (plan !== null) notify(PLAN_MOVED);
  }, [open, publish.isPending, liveId, reading, review, plan, planId]);

  const blocked = review === null ? undefined : review.blocked;
  useEffect(() => {
    if (open && blocked === undefined) return;
    const taken = open && offered.current && typeof blocked === 'string';
    offered.current = open && blocked === null;
    if (!taken) return;
    say(blocked);
    keep.current?.focus({ preventScroll: true });
  }, [open, blocked]);

  return {
    keep,
    review,
    open: open && review !== null,
    error,
    unsaved,
    unsure,
    ticks,
    ready,
    waiting,
    stale,
    reread: reload,
    busy: publish.isPending,
    show: () => {
      sending.current = false;
      setError('');
      setGiven(NO_TICKS);
      setOpenedOn(planId);
      notify('');
      setOpen(true);
    },
    close: () => {
      if (!publish.isPending) setOpen(false);
    },
    hide: () => setOpen(false),
    tickOutside: tick('outside'),
    tickReviewed: tick('reviewed'),
    act: () => {
      if (plan === null || review?.blocked !== null || waiting || stale) return;
      if (publish.isPending || sending.current) return;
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
      onSend(planId);
      publish.mutate(
        {
          planId,
          reviewed: true,
          ...(review.outside === null ? {} : { acknowledgeDrift: true }),
          shown: plan.items.map(({ id, foodId, portionGrams }) => ({ id, foodId, portionGrams })),
        },
        {
          onSuccess: () => {
            lost.current = null;
            setOpen(false);
            say(review.published);
            landed();
          },
          onError: (cause) => {
            sending.current = false;
            lost.current = unanswered(cause) ? { id: planId, words: review.published } : null;
            console.error('[plan.publish] failed', { clientId, planId, cause });
            if (!unanswered(cause)) refused(planId);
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
