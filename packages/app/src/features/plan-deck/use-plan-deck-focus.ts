'use client';

import { useEffect, useRef, type RefObject } from 'react';

export const usePlanDeckFocus = (
  page: RefObject<HTMLElement | null>,
  covered: () => boolean,
): RefObject<string | null> => {
  const focusAt = useRef<string | null>(null);
  useEffect(() => {
    const at = focusAt.current;
    if (at === null || page.current === null) return;
    const target = page.current.querySelector<HTMLElement>(at);
    if (target === null) return;
    focusAt.current = null;
    if (!covered()) target.focus({ preventScroll: true });
  });
  return focusAt;
};
