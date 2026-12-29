'use client';

import { onlineManager } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { ApiError } from '@gymos/contracts';
import type { PlanDrift, PlanWithItems } from '@gymos/contracts';
import { useStartNewDraft } from '../../api';
import type { FailedSave } from '../../api/failed-save';
import { mayBeSaved } from '../task-form/task-form-unanswered';
import { DRAFT_EXISTS_LINE, newDraftLine, newDraftRefusal } from './plan-deck-new-draft';
import { generateHolds } from './plan-deck-view';

type Sent = {
  planId: string;
  version: number;
  reason: string | undefined;
  canHaveArrived: boolean;
};
type Made =
  | { planId: string; kind: 'exists' }
  | { planId: string; kind: 'made'; started: string; notResized: number };

export type NewDraftFailure = { text: string; onRetry: (() => void) | null };

export const usePlanDeckNewDraft = ({
  clientId,
  failedSave,
  refetching,
  plan,
  drift,
  say,
  moved,
  started,
  ended,
}: {
  clientId: string;
  failedSave: FailedSave | undefined;
  refetching: boolean;
  plan: PlanWithItems | undefined;
  drift: PlanDrift | undefined;
  say: (text: string) => void;
  moved: () => void;
  started: () => void;
  ended: () => void;
}) => {
  const ask = useStartNewDraft(clientId, failedSave);
  const sent = useRef<Sent | null>(null);
  const [made, setMade] = useState<Made | null>(null);
  const busy = generateHolds({
    pending: ask.isPending,
    succeeded: ask.isSuccess,
    refetching,
  });
  const refusal =
    ask.error === null ? null : newDraftRefusal(ask.error, sent.current?.canHaveArrived ?? true);

  const startedWords = (draft: PlanWithItems['plan']) =>
    `Draft version ${draft.version} started from version ${sent.current?.version}.`;
  const isUnsure =
    ask.error !== null && mayBeSaved(ask.error, sent.current?.canHaveArrived ?? true);
  const send = (next: Omit<Sent, 'canHaveArrived'>) => {
    if (busy) return;
    sent.current = { ...next, canHaveArrived: isUnsure || onlineManager.isOnline() };
    setMade(null);
    ask.mutate({ planId: next.planId, reason: next.reason });
  };
  const again = (reason = sent.current?.reason) => {
    if (sent.current !== null) send({ ...sent.current, reason });
  };

  useEffect(() => {
    if (busy) return;
    if (ask.isSuccess) {
      const { plan: draft, notResized } = ask.data;
      setMade({
        planId: draft.id,
        kind: 'made',
        started: startedWords(draft),
        notResized: notResized.length,
      });
      started();
      ask.reset();
    } else if (refusal?.kind === 'exists') {
      setMade({ planId: refusal.planId, kind: 'exists' });
      started();
      ask.reset();
    } else if (refusal?.kind === 'moved') {
      moved();
      ask.reset();
    }
    if (refusal !== null && refusal.kind !== 'gate') ended();
  }, [busy, ask.isSuccess, ask.error]);

  useEffect(() => {
    if (busy || !isUnsure || plan?.plan.status !== 'DRAFT') return;
    if (plan.plan.id === sent.current?.planId) return;
    setMade(
      plan.plan.startedFrom?.id === sent.current?.planId
        ? {
            planId: plan.plan.id,
            kind: 'made',
            started: startedWords(plan.plan),
            notResized: 0,
          }
        : { planId: plan.plan.id, kind: 'exists' },
    );
    started();
    ask.reset();
  }, [busy, isUnsure, plan?.plan.id]);

  useEffect(() => {
    if (ask.error === null || ask.error instanceof ApiError) return;
    console.error('[plan.new-draft] failed before the server answered', {
      clientId,
      cause: ask.error,
    });
  }, [ask.error, clientId]);

  const onDraft = made !== null && plan?.plan.id === made.planId ? plan : null;
  const first = useRef<{ made: Made; items: PlanWithItems['items'] } | null>(null);
  useEffect(() => {
    if (made === null || onDraft === null) return;
    if (first.current?.made !== made) first.current = { made, items: onDraft.items };
    else if (first.current.items !== onDraft.items) setMade(null);
  }, [made, onDraft?.items]);

  const lineOf = (): { text: string; warn: boolean } | null => {
    if (made === null || onDraft === null) return null;
    if (made.kind === 'exists') return { text: DRAFT_EXISTS_LINE, warn: false };
    const forbidden = new Set(
      [...(drift?.allergens.conflicts ?? []), ...(drift?.ruleConflicts ?? [])].map(
        (c) => `${c.mealIndex}.${c.day}`,
      ),
    ).size;
    const text = newDraftLine(made.notResized, forbidden);
    return text === null ? null : { text, warn: true };
  };
  const line = lineOf();
  const said = useRef<Made | null>(null);
  useEffect(() => {
    if (made === null || said.current === made || onDraft === null) return;
    if (drift?.planId !== made.planId) return;
    said.current = made;
    say(
      made.kind === 'exists'
        ? DRAFT_EXISTS_LINE
        : [made.started, line?.text].filter((words) => words !== undefined).join(' '),
    );
  }, [made, onDraft, drift]);

  const failure: NewDraftFailure | null =
    refusal?.kind === 'line'
      ? { text: refusal.line, onRetry: refusal.retry ? () => again() : null }
      : null;

  return {
    busy,
    line,
    failure,
    gate: refusal?.kind === 'gate' && !busy ? refusal.line : null,
    start: (planId: string, version: number) => send({ planId, version, reason: undefined }),
    act: (reason: string) => again(reason),
    keep: () => ask.reset(),
    forget: () => setMade(null),
    hide: () => {
      setMade(null);
      if (!ask.isPending) ask.reset();
    },
  };
};
