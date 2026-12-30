'use client';

import { useEffect, useRef } from 'react';
import { GD_MS, useReducedMotion } from '@gymos/ui';
import { useGdSheetFocus } from '../../glass-deck/gd-sheet/use-gd-sheet-focus';
import { useGdSheetInert } from '../../glass-deck/gd-sheet/use-gd-sheet-inert';
import { useGdSheetPresence } from '../../glass-deck/gd-sheet/use-gd-sheet-presence';
import { useGdSidebar } from '../../glass-deck/use-gd-sidebar';
import { PLAN_LEAVE_MS } from './plan-deck-save-css';

export const nextMenuRow = (at: number, count: number, key: string): number | null =>
  key === 'ArrowDown'
    ? (at + 1) % count
    : key === 'ArrowUp'
      ? (Math.max(at, 0) + count - 1) % count
      : key === 'Home'
        ? 0
        : key === 'End'
          ? count - 1
          : null;

export const usePlanDeckMenu = (open: boolean, onClose: () => void) => {
  const reduced = useReducedMotion();
  const desktop = useGdSidebar();
  const { mounted, shown } = useGdSheetPresence(open, reduced ? GD_MS.reduced : PLAN_LEAVE_MS);
  const hostRef = useGdSheetInert(open);
  const first = useRef<HTMLButtonElement | null>(null);
  const { ref } = useGdSheetFocus({ open, onClose, initialFocus: first });

  useEffect(
    function listenForMenuNavigationKeys() {
      if (!open) return undefined;
      const onKey = (e: KeyboardEvent) => {
        const menu = ref.current;
        if (!(menu instanceof HTMLElement)) return;
        const rows = [...menu.querySelectorAll<HTMLElement>('[role=menuitem]')];
        const at = rows.findIndex((r) => r === document.activeElement);
        const next = nextMenuRow(at, rows.length, e.key);
        if (next === null) return;
        e.preventDefault();
        rows[next]?.focus();
      };
      document.addEventListener('keydown', onKey);
      return () => document.removeEventListener('keydown', onKey);
    },
    [open, ref],
  );

  return { mounted, shown, desktop, hostRef, ref, first };
};
