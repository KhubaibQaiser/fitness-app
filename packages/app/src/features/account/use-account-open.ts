'use client';

import { useLayoutEffect, useRef } from 'react';
import { GD_MS, gdAnimate, gdSpringCurve, gdSpringEasing, useReducedMotion } from '@gymos/ui';

export const useAccountOpen = <E>(shown: boolean, turn: number) => {
  const ref = useRef<E>(null);
  const reduced = useReducedMotion();
  useLayoutEffect(() => {
    const el = ref.current;
    if (!shown || !(el instanceof HTMLElement)) return;
    void gdAnimate(
      el,
      [
        { height: '0px', opacity: 0 },
        { height: `${el.offsetHeight}px`, opacity: 1 },
      ],
      { dur: gdSpringCurve('layout').durationMs, ease: gdSpringEasing('layout') },
      { reduced },
    );
  }, [shown, turn]);
  return ref;
};

export const useAccountFadeIn = (shown: boolean) => {
  const ref = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const first = useRef(shown);
  useLayoutEffect(() => {
    if (first.current === shown || ref.current === null) return;
    first.current = shown;
    if (!shown) return;
    void gdAnimate(ref.current, [{ opacity: 0 }, { opacity: 1 }], { dur: GD_MS.move }, { reduced });
  }, [shown]);
  return ref;
};
