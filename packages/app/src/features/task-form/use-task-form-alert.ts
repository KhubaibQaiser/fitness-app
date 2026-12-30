'use client';

import { useEffect, useRef } from 'react';
import type { TamaguiElement } from 'tamagui';

const SETTLE_MS = 300;

export const useTaskFormAlert = (words: object | null, reduced: boolean) => {
  const ref = useRef<TamaguiElement>(null);
  useEffect(
    function scrollAlertIntoView() {
      if (words === null) return undefined;
      const timer = setTimeout(() => {
        if (ref.current instanceof HTMLElement)
          ref.current.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' });
      }, SETTLE_MS);
      return () => clearTimeout(timer);
    },
    [words, reduced],
  );
  return ref;
};
