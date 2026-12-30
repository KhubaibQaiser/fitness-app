'use client';

import { useId } from 'react';
import { GD_MS, useReducedMotion } from '@gymos/ui';
import { useGdSheetFocus } from '../../glass-deck/gd-sheet/use-gd-sheet-focus';
import { useGdSheetInert } from '../../glass-deck/gd-sheet/use-gd-sheet-inert';
import { useGdSheetPresence } from '../../glass-deck/gd-sheet/use-gd-sheet-presence';
import type { IntakeLeave } from './use-intake-leave';

export const useIntakeCloseDialog = ({ isAsking, stay, keepRef }: IntakeLeave) => {
  const reduced = useReducedMotion();
  const { mounted, shown } = useGdSheetPresence(isAsking, reduced ? GD_MS.reduced : GD_MS.move);
  const hostRef = useGdSheetInert(isAsking);
  const { ref } = useGdSheetFocus({ open: isAsking, onClose: stay, initialFocus: keepRef });
  const id = useId();
  return { mounted, shown, hostRef, ref, titleId: `${id}-t`, lineId: `${id}-l` };
};
