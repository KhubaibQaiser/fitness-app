'use client';

import { useEffect, useState } from 'react';
import type { TamaguiElement } from 'tamagui';
import { gdInertClaim } from '../gd-inert';

/**
 * Web: while the sheet is open, everything behind it is inert (9.6, 12). It lets go the moment `open` goes false, not
 * when the leaving sheet unmounts, so focus can go back to the control that opened it (an inert one cannot take it). Put the returned callback ref on the element
 * that holds the scrim and the dialog; it is released when the sheet closes or unmounts.
 */
export const useGdSheetInert = (open: boolean) => {
  const [host, setHost] = useState<TamaguiElement | HTMLElement | null>(null);
  useEffect(
    function holdPageInertWhileSheetIsOpen() {
      if (!open || !(host instanceof HTMLElement)) return undefined;
      return gdInertClaim(host, document.body);
    },
    [host, open],
  );
  return setHost;
};
