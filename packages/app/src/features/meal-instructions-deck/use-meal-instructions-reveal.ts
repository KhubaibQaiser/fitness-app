'use client';

import { useEffect, useRef } from 'react';
import type { TamaguiElement } from 'tamagui';

const REVEAL_MS = 300;

export const useMealInstructionsReveal = (failed: boolean, reduced: boolean) => {
  const ref = useRef<TamaguiElement>(null);
  useEffect(
    function revealSaveFailure() {
      if (!failed) return undefined;
      const timer = setTimeout(() => {
        if (ref.current instanceof HTMLElement)
          ref.current.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' });
      }, REVEAL_MS);
      return () => clearTimeout(timer);
    },
    [failed, reduced],
  );
  return ref;
};
