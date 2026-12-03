'use client';

import { startTransition, useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from '@gymos/ui';
import { announce, focusRow } from './queue-focus';
import {
  handOff,
  type FilterKey,
  type LeavingRow,
  type QueueEntry,
  type QueueSnapshot,
} from './today-queue';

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
  const [leaving, setLeaving] = useState<LeavingRow[]>([]);
  const [heldLead, setHeldLead] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const before = useRef<QueueSnapshot>({ scopeKey, loaded, entries });
  useEffect(() => {
    const previous = before.current;
    before.current = { scopeKey, loaded, entries };
    const step = handOff(previous, before.current, filter);
    setLeaving(step.leaving);
    setHeldLead(step.nextLead);
    if (step.message === null) return undefined;
    setStatus(step.message);
    announce(step.message);
    if (step.nextLead === null) return undefined;
    focusRow(step.nextLead);
    // Reduced motion: the rows snap after the 120 ms fade, and so does the lead.
    const close = reduced
      ? motion.duration.reducedFade
      : motion.duration.fast + motion.duration.base;
    const timer = setTimeout(() => startTransition(() => setHeldLead(null)), close);
    return () => clearTimeout(timer);
  }, [scopeKey, loaded, entries, filter, reduced]);

  return {
    leaving,
    heldLead,
    status,
    /** `ListRowMotion`'s `onExited`: the row goes in a transition, so the rows below move. */
    onRowExited: (key: string) =>
      startTransition(() => setLeaving((rows) => rows.filter((r) => r.entry.key !== key))),
  };
};
