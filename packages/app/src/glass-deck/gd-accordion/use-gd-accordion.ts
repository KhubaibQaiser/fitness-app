'use client';

import { useId, useRef, type KeyboardEvent } from 'react';
import { useReducedMotion } from '@gymos/ui';
import { gdAccordionKey } from './gd-accordion-keys';

/** The accordion's ids, its header refs and the keys that move between them (shared 9.40). */
export const useGdAccordion = (count: number) => {
  const base = useId();
  const reduced = useReducedMotion();
  const headers = useRef<(HTMLButtonElement | null)[]>([]);
  return {
    reduced,
    headerId: (i: number) => `${base}-h${i}`,
    bodyId: (i: number) => `${base}-b${i}`,
    bind: (i: number) => (el: HTMLButtonElement | null) => {
      headers.current[i] = el;
    },
    onKeyDown: (i: number) => (e: KeyboardEvent<HTMLButtonElement>) => {
      const next = gdAccordionKey(e.key, i, count);
      if (next === null) return;
      e.preventDefault();
      headers.current[next]?.focus();
    },
  };
};
