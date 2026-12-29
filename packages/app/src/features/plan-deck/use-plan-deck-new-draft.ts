'use client';

import { useEffect, useRef, useState } from 'react';
import { ApiError } from '@gymos/contracts';
import type { PlanDrift, PlanWithItems } from '@gymos/contracts';
import { useStartNewDraft } from '../../api';
import type { FailedSave } from '../../api/failed-save';
import { DRAFT_EXISTS_LINE, newDraftLine, newDraftRefusal } from './plan-deck-new-draft';
import { generateHolds } from './plan-deck-view';

type Sent = { planId: string; version: number; reason: string | undefined };
type Made =
  { planId: string; kind: 'exists' } | { planId: string; kind: 'made'; notResized: number };

export type NewDraftLine =
  | { kind: 'done'; text: string; warn: boolean }
  | { kind: 'failed'; text: string; onRetry: (() => void) | null };

export const usePlanDeckNewDraft = ({
  clientId,
  failedSave,
  refetching,
  plan,
  drift,
  say,
  moved,
  started,
}: {
  clientId: string;
  failedSave: FailedSave | undefined;
  refetching: boolean;
  plan: PlanWithItems | undefined;
  drift: PlanDrift | undefined;
  say: (text: string) => void;
  moved: () => void;
  started: () => void;
}) => {
  const ask = useStartNewDraft(clientId, failedSave);
  const sent = useRef<Sent | null>(null);
  const [made, setMade] = useState<Made | null>(null);
  const busy = generateHolds({
    pending: ask.isPending,
    succeeded: ask.isSuccess,
    refetching,
  });
  const refusal = ask.error === null ? null : newDraftRefusal(ask.error);

  const send = (next: Sent) => {
    if (busy) return;
    sent.current = next;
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
      setMade({ planId: draft.id, kind: 'made', notResized: notResized.length });
      say(`Draft version ${draft.version} started from version ${sent.current?.version}.`);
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
  }, [busy, ask.isSuccess, ask.error]);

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

  const lineOf = (): NewDraftLine | null => {
    if (refusal?.kind === 'line')
      return {
        kind: 'failed',
        text: refusal.line,
        onRetry: refusal.retry ? () => again() : null,
      };
    if (made === null || onDraft === null) return null;
    if (made.kind === 'exists') return { kind: 'done', text: DRAFT_EXISTS_LINE, warn: false };
    const forbidden = new Set(
      [...(drift?.allergens.conflicts ?? []), ...(drift?.ruleConflicts ?? [])].map(
        (c) => `${c.mealIndex}.${c.day}`,
      ),
    ).size;
    const text = newDraftLine(made.notResized, forbidden);
    return text === null ? null : { kind: 'done', text, warn: true };
  };

  return {
    busy,
    line: lineOf(),
    gate: refusal?.kind === 'gate' && !busy ? refusal.line : null,
    start: (planId: string, version: number) => send({ planId, version, reason: undefined }),
    act: (reason: string) => again(reason),
    forget: () => setMade(null),
    hide: () => {
      setMade(null);
      if (!ask.isPending) ask.reset();
    },
  };
};
