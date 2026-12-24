'use client';

import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';

const isPlace = (el: Element | null): el is HTMLElement =>
  el instanceof HTMLElement && el !== document.body && el.isConnected;

export const useClientPageUncovered = (
  covered: boolean,
  back: RefObject<{ focus: (options?: FocusOptions) => void } | null>,
) => {
  const from = useRef<Element | null>(null);
  const was = useRef(covered);
  useLayoutEffect(() => {
    if (covered) from.current = document.activeElement;
  }, [covered]);
  useEffect(() => {
    const uncovered = was.current && !covered;
    was.current = covered;
    if (!uncovered || isPlace(document.activeElement)) return;
    if (isPlace(from.current)) from.current.focus({ preventScroll: true });
    if (!isPlace(document.activeElement)) back.current?.focus({ preventScroll: true });
  }, [covered]);
};
