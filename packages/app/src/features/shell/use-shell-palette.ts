'use client';

import { useContext } from 'react';
import { ShellPaletteContext, type ShellPalette } from './shell-palette-context';

/** The palette `AppShell` holds. A panel frame outside the coach shell is a wiring bug, so it throws. */
export const useShellPalette = (): ShellPalette => {
  const palette = useContext(ShellPaletteContext);
  if (palette === null) throw new Error('useShellPalette needs the coach shell (AppShell)');
  return palette;
};
