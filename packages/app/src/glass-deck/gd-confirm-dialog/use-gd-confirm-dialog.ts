'use client';

import { useId, useRef } from 'react';
import { GD_MS, useReducedMotion } from '@gymos/ui';
import { useGdSheetFocus } from '../gd-sheet/use-gd-sheet-focus';
import { useGdSheetInert } from '../gd-sheet/use-gd-sheet-inert';
import { useGdSheetPresence } from '../gd-sheet/use-gd-sheet-presence';
import { GD_CONFIRM_OUT_MS } from './gd-confirm-dialog-web-css';

export const useGdConfirmDialog = (open: boolean, onKeep: () => void) => {
  const reduced = useReducedMotion();
  const { mounted, shown } = useGdSheetPresence(open, reduced ? GD_MS.reduced : GD_CONFIRM_OUT_MS);
  const hostRef = useGdSheetInert(open);
  const keepRef = useRef<HTMLButtonElement>(null);
  const { ref } = useGdSheetFocus({ open, onClose: onKeep, initialFocus: keepRef });
  const id = useId();
  return { mounted, shown, hostRef, ref, keepRef, titleId: `${id}-t`, lineId: `${id}-l` };
};
