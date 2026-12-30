'use client';

import { useEffect, useRef, type RefObject } from 'react';

export const usePlanDeckFocus = (
  page: RefObject<HTMLElement | null>,
  covered: () => boolean,
  intoView: string | null = null,
): RefObject<string | null> => {
  const focusAt = useRef<string | null>(null);
  useEffect(function restoreRequestedPlanFocus() {
    const at = focusAt.current;
    if (at === null || page.current === null) return;
    const target = page.current.querySelector<HTMLElement>(at);
    if (target === null) return;
    focusAt.current = null;
    if (covered()) return;
    target.focus({ preventScroll: true });
    if (at === intoView && target.matches(':focus-visible'))
      target.scrollIntoView({ block: 'nearest' });
  });
  return focusAt;
};
