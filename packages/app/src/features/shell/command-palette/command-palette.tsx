'use client';

import { PaletteWindow } from './palette-window';
import { usePalettePresence } from './use-palette-presence';

export const CommandPalette = ({ open, onClose }: { open: boolean; onClose: () => void }) => {
  const { mounted, shown, reduced, opening } = usePalettePresence(open);
  return mounted ? (
    <PaletteWindow key={opening} open={open} shown={shown} reduced={reduced} onClose={onClose} />
  ) : null;
};
