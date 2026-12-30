'use client';

import { useLayoutEffect, type RefObject } from 'react';

/**
 * Web: gives the code input `pattern="[0-9]*"` (shared design.md 9.13). React Native Web's `TextInput` takes
 * no such prop, so the attribute is set on the element. The digits-only rule itself is the input filter.
 */
export const useGdCodePattern = (input: RefObject<unknown>) => {
  useLayoutEffect(
    function setNumericInputPattern() {
      const el = input.current;
      if (el instanceof HTMLInputElement) el.setAttribute('pattern', '[0-9]*');
    },
    [input],
  );
};
