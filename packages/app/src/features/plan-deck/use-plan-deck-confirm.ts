'use client';

import { useId, useRef, type RefObject } from 'react';
import { GD_MS, useReducedMotion } from '@gymos/ui';
import { useGdSheetFocus } from '../../glass-deck/gd-sheet/use-gd-sheet-focus';
import { useGdSheetInert } from '../../glass-deck/gd-sheet/use-gd-sheet-inert';
import { useGdSheetPresence } from '../../glass-deck/gd-sheet/use-gd-sheet-presence';
import { PLAN_LEAVE_MS } from './plan-deck-save-css';

export const usePlanDeckConfirm = (
  open: boolean,
  onKeep: () => void,
  returnFocus?: RefObject<HTMLElement | null>,
) => {
  const reduced = useReducedMotion();
  const { mounted, shown } = useGdSheetPresence(open, reduced ? GD_MS.reduced : PLAN_LEAVE_MS);
  const hostRef = useGdSheetInert(open);
  const keep = useRef<HTMLButtonElement | null>(null);
  const { ref } = useGdSheetFocus({
    open,
    onClose: onKeep,
    initialFocus: keep,
    ...(returnFocus === undefined ? {} : { returnFocus }),
  });
  const id = useId();
  return { mounted, shown, hostRef, ref, keep, titleId: `${id}-t`, lineId: `${id}-l` };
};
