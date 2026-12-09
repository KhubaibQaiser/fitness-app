'use client';

import { useEffect, useRef, type RefObject } from 'react';
import type { TamaguiElement } from 'tamagui';
import { GD_SHEET } from '@gymos/ui';
import { trapTab } from '../features/shell/focus-trap';

/**
 * Web: the open sheet's keyboard and focus (9.6, 12). Focus moves to `initialFocus` 60 ms after opening and
 * returns to the control that had it when the sheet closes (if that control is still on the page); Escape closes;
 * Tab stays inside. Put `ref` on the dialog.
 */
export const useGdSheetFocus = ({
  open,
  onClose,
  initialFocus,
}: {
  open: boolean;
  onClose: () => void;
  initialFocus?: RefObject<{ focus: () => void } | null>;
}) => {
  const ref = useRef<TamaguiElement | null>(null);
  const live = useRef({ onClose, initialFocus });
  live.current = { onClose, initialFocus };
  useEffect(() => {
    if (!open) return undefined;
    const opener = document.activeElement;
    const timer = setTimeout(() => {
      const target = live.current.initialFocus?.current ?? ref.current;
      target?.focus();
    }, GD_SHEET.focusDelayMs);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        live.current.onClose();
        return;
      }
      const dialog = ref.current;
      if (e.key !== 'Tab' || !(dialog instanceof HTMLElement)) return;
      const to = trapTab(dialog, document.activeElement, e.shiftKey);
      if (to === null) return;
      e.preventDefault();
      to.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('keydown', onKey);
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, [open]);
  return { ref };
};
