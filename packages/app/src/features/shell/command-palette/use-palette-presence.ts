'use client';

import { useState } from 'react';
import { useReducedMotion } from '@gymos/ui';
import { useGdSheetPresence } from '../../../glass-deck/gd-sheet/use-gd-sheet-presence';
import { paletteOutMs } from './palette-look';

export const usePalettePresence = (open: boolean) => {
  const reduced = useReducedMotion();
  const presence = useGdSheetPresence(open, paletteOutMs(reduced));
  const [seen, setSeen] = useState({ open, opening: 0 });
  if (seen.open !== open) setSeen({ open, opening: seen.opening + (open ? 1 : 0) });
  return { ...presence, reduced, opening: seen.opening };
};
