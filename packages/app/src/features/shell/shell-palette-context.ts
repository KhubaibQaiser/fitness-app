'use client';

import { createContext } from 'react';
import type { usePaletteShortcut } from './use-command-palette';

export type ShellPalette = ReturnType<typeof usePaletteShortcut>;

/** The shell's command palette (open state, shortcut label, show), for the panel frame's search field. */
export const ShellPaletteContext = createContext<ShellPalette | null>(null);
