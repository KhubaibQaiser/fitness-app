'use client';

import { useLayoutEffect, type RefObject } from 'react';
import type { GdInputInstance } from './gd-field-types';

/**
 * Web: gives the code input `pattern="[0-9]*"` (shared design.md 9.13). React Native Web's `TextInput` takes
 * no such prop, so the attribute is set on the element. The digits-only rule itself is the input filter.
 */
export const useGdCodePattern = (input: RefObject<GdInputInstance | null>) => {
  useLayoutEffect(() => {
    const el = input.current as unknown;
    if (el instanceof HTMLInputElement) el.setAttribute('pattern', '[0-9]*');
  }, [input]);
};
