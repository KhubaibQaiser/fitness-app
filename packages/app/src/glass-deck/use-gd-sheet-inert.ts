'use client';

import { useEffect, useState } from 'react';
import type { TamaguiElement } from 'tamagui';
import { gdInertClaim } from './gd-inert';

/**
 * Web: while the sheet is open, everything behind it is inert (9.6, 12). Put the returned callback ref on the element
 * that holds the scrim and the dialog; it is released when the sheet closes or unmounts.
 */
export const useGdSheetInert = () => {
  const [host, setHost] = useState<TamaguiElement | null>(null);
  useEffect(() => {
    if (!(host instanceof HTMLElement)) return undefined;
    return gdInertClaim(host, document.body);
  }, [host]);
  return setHost;
};
