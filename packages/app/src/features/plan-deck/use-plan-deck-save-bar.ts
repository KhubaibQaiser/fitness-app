'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';
import type { TamaguiElement } from 'tamagui';
import { useReducedMotion } from '@gymos/ui';
import { useGdSheetPresence } from '../../glass-deck/gd-sheet/use-gd-sheet-presence';
import { PLAN_LEAVE_MS } from './plan-deck-save-css';
import type { SaveBar } from './plan-deck-save-words';

export const usePlanDeckSaveBar = (
  bar: SaveBar | null,
  returnFocus: RefObject<HTMLElement | null>,
) => {
  const isStill = useReducedMotion();
  const { mounted } = useGdSheetPresence(bar !== null, isStill ? 0 : PLAN_LEAVE_MS);
  const [last, setLast] = useState(bar);
  const [told, setTold] = useState('');
  const box = useRef<TamaguiElement | null>(null);
  const lastKind = useRef(bar?.kind ?? null);
  const kind = bar?.kind ?? null;

  useEffect(() => {
    if (bar !== null) setLast(bar);
  }, [kind, bar?.line, bar?.small]);

  useEffect(() => {
    setTold(bar === null ? '' : [bar.line, bar.small].filter((w) => w !== null).join(' '));
    const was = lastKind.current;
    lastKind.current = kind;
    const at = document.activeElement;
    if (was === null || was === kind || !(box.current instanceof HTMLElement)) return;
    const isInBar = box.current.contains(at);
    if (at !== document.body && !(isInBar && bar?.main == null)) return;
    const inBar = bar === null ? null : box.current.querySelector<HTMLElement>('button');
    (inBar ?? returnFocus.current)?.focus({ preventScroll: true });
  }, [kind]);

  useEffect(() => {
    const el = box.current;
    if (!(el instanceof HTMLElement)) return;
    const page = el.parentElement;
    if (page === null) throw new Error('usePlanDeckSaveBar: the bar has no page');
    const sizes = new ResizeObserver(() =>
      page.style.setProperty('--bar-h', `${el.offsetHeight}px`),
    );
    sizes.observe(el);
    return () => {
      sizes.disconnect();
      page.style.removeProperty('--bar-h');
    };
  }, [mounted]);

  return { box, told, bar: bar ?? last, isLeaving: bar === null, isMounted: mounted };
};
