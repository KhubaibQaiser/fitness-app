'use client';

import { startTransition, useEffect, useState } from 'react';
import { motion, useReducedMotion } from '@gymos/ui';
import { announce, focusInQueue, focusRow } from './queue-focus';
import {
  handOff,
  type FilterKey,
  type HandOff,
  type LeavingRow,
  type QueueEntry,
} from './today-queue';

const NO_STEP: HandOff = { leaving: [], message: null, nextLead: null };

/**
 * A task done (motion.md §5.1): its row leaves in place, then the rows below close up. When it was the
 * lead, the new state commits at once (the status, focus on the new lead); only the new lead's grow
 * waits, on the token timer, for the exit and the move. Any later update jumps to the final state.
 */
export const useLeadHandOff = (
  scopeKey: string,
  loaded: boolean,
  entries: QueueEntry[],
  filter: FilterKey | null,
) => {
  const reduced = useReducedMotion();
  const [seen, setSeen] = useState({ scopeKey, loaded, entries, filter });
  const [step, setStep] = useState(NO_STEP);
  const [leaving, setLeaving] = useState<LeavingRow[]>([]);
  const [heldLead, setHeldLead] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  // React's adjust-on-change pattern, as the kit's `use-queue-row-fade.ts`: worked out in the render that
  // brings the new list, so that one commit keeps the done row's element in its place and holds the new
  // lead's grow. From an effect it landed a commit late: the row was removed, then drawn again (review 2).
  if (
    seen.scopeKey !== scopeKey ||
    seen.loaded !== loaded ||
    seen.entries !== entries ||
    seen.filter !== filter
  ) {
    const next = handOff(seen, { scopeKey, loaded, entries }, filter);
    setSeen({ scopeKey, loaded, entries, filter });
    setStep(next);
    setLeaving(next.leaving);
    setHeldLead(next.nextLead);
    if (next.message !== null) setStatus(next.message);
  }

  useEffect(
    function announceAndFocusLeadHandoff() {
      if (step.message === null) return undefined;
      announce(step.message);
      if (step.nextLead === null) return undefined;
      // A background refetch must not pull focus out of the switch, a chip or the command palette.
      if (focusInQueue()) focusRow(step.nextLead);
      // Reduced motion: the rows snap after the 120 ms fade, and so does the lead.
      const close = reduced
        ? motion.duration.reducedFade
        : motion.duration.fast + motion.duration.base;
      const timer = setTimeout(() => startTransition(() => setHeldLead(null)), close);
      return () => clearTimeout(timer);
    },
    [step, reduced],
  );

  return {
    leaving,
    heldLead,
    status,
    /** `ListRowMotion`'s `onExited`: the row goes in a transition, so the rows below move. */
    onRowExited: (key: string) =>
      startTransition(() => setLeaving((rows) => rows.filter((r) => r.entry.key !== key))),
  };
};
