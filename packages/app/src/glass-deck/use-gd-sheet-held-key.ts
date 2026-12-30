'use client';

import { useEffect, type RefObject } from 'react';
import type { TamaguiElement } from 'tamagui';

export const useGdSheetHeldKey = (dialog: RefObject<TamaguiElement | null>, isAsking: boolean) => {
  useEffect(
    function blockHeldConfirmationKeys() {
      const el = dialog.current;
      if (!isAsking || !(el instanceof HTMLElement)) return undefined;
      const onKeyDown = (e: KeyboardEvent) => {
        if (e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault();
      };
      el.addEventListener('keydown', onKeyDown);
      return () => el.removeEventListener('keydown', onKeyDown);
    },
    [dialog, isAsking],
  );
};
