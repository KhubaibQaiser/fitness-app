'use client';

import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import type { TamaguiElement } from 'tamagui';
import { GD_SHEET, trapTab } from '@gymos/ui';

type Focusable = RefObject<{ focus: (options?: FocusOptions) => void } | null>;

/** The page must never scroll for a focus (the panel is partly off screen at 60 ms), as the prototype's calls say. */
const KEEP_PLACE = { preventScroll: true } as const;

const LAYERS = 'dialog,[role=dialog],[role=alertdialog]';

/**
 * Web: the open sheet's keyboard and focus (9.6, 12). Focus moves to `initialFocus` 60 ms after opening and returns
 * to the control that had it when the sheet closes, or to `returnFocus` (the screen's primary control) when that one
 * has left the page; Escape closes unless text is being composed or a field already took it; Tab stays inside, over
 * the stops that can be seen. While another sheet or dialog is open over it, its keys are that one's. Put `ref` on the dialog.
 */
export const useGdSheetFocus = ({
  open,
  onClose,
  initialFocus,
  returnFocus,
}: {
  open: boolean;
  onClose: () => void;
  initialFocus?: Focusable;
  returnFocus?: Focusable;
}) => {
  const ref = useRef<TamaguiElement | null>(null);
  const live = useRef({ onClose, initialFocus, returnFocus });
  useLayoutEffect(
    function syncSheetFocusTargets() {
      live.current = { onClose, initialFocus, returnFocus };
    },
    [onClose, initialFocus, returnFocus],
  );
  useEffect(
    function manageSheetFocusAndKeys() {
      if (!open) return undefined;
      const opener = document.activeElement;
      const timer = setTimeout(() => {
        const target = live.current.initialFocus?.current ?? ref.current;
        target?.focus(KEEP_PLACE);
      }, GD_SHEET.focusDelayMs);
      const onKey = (e: KeyboardEvent) => {
        const layer = e.target instanceof HTMLElement ? e.target.closest(LAYERS) : null;
        if (layer !== null && layer !== ref.current) return;
        const dialog = ref.current;
        if (dialog instanceof HTMLElement && dialog.closest('[inert]') !== null) return;
        if (e.key === 'Escape') {
          if (e.isComposing || e.defaultPrevented) return;
          e.preventDefault();
          live.current.onClose();
          return;
        }
        if (e.key !== 'Tab' || !(dialog instanceof HTMLElement)) return;
        const to = trapTab(
          dialog,
          document.activeElement,
          e.shiftKey,
          (stop) => stop.getClientRects().length > 0,
        );
        if (to === null) return;
        e.preventDefault();
        to.focus(KEEP_PLACE);
      };
      document.addEventListener('keydown', onKey);
      return () => {
        clearTimeout(timer);
        document.removeEventListener('keydown', onKey);
        if (opener instanceof HTMLElement && opener.isConnected) opener.focus(KEEP_PLACE);
        else live.current.returnFocus?.current?.focus(KEEP_PLACE);
      };
    },
    [open],
  );
  return { ref };
};
