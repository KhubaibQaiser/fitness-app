'use client';

import { useId, useRef } from 'react';
import { GD_MS, useReducedMotion } from '@gymos/ui';
import { useGdSheetFocus } from '../../glass-deck/use-gd-sheet-focus';
import { useGdSheetInert } from '../../glass-deck/use-gd-sheet-inert';
import { useGdSheetPresence } from '../../glass-deck/use-gd-sheet-presence';
import { PLAN_LEAVE_MS } from './plan-deck-edit-css';

export const usePlanDeckConfirm = (open: boolean, onKeep: () => void) => {
  const reduced = useReducedMotion();
  const { mounted, shown } = useGdSheetPresence(open, reduced ? GD_MS.reduced : PLAN_LEAVE_MS);
  const hostRef = useGdSheetInert(open);
  const keep = useRef<HTMLButtonElement | null>(null);
  const { ref } = useGdSheetFocus({ open, onClose: onKeep, initialFocus: keep });
  const id = useId();
  return { mounted, shown, hostRef, ref, keep, titleId: `${id}-t`, lineId: `${id}-l` };
};
