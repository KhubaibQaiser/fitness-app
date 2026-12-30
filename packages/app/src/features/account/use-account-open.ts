'use client';

import { useEffectEvent, useLayoutEffect, useRef } from 'react';
import { GD_MS, gdAnimate, gdSpringCurve, gdSpringEasing, useReducedMotion } from '@gymos/ui';

export const useAccountOpen = <E>(shown: boolean, turn: number) => {
  const ref = useRef<E>(null);
  const reduced = useReducedMotion();
  const animateOpen = useEffectEvent((el: HTMLElement) => {
    void gdAnimate(
      el,
      [
        { height: '0px', opacity: 0 },
        { height: `${el.offsetHeight}px`, opacity: 1 },
      ],
      { dur: gdSpringCurve('layout').durationMs, ease: gdSpringEasing('layout') },
      { reduced },
    );
  });
  useLayoutEffect(
    function animateOpenedWell() {
      const el = ref.current;
      if (!shown || !(el instanceof HTMLElement)) return;
      animateOpen(el);
    },
    [shown, turn],
  );
  return ref;
};

export const useAccountFadeIn = (shown: boolean) => {
  const ref = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const first = useRef(shown);
  const fadeIn = useEffectEvent((el: HTMLElement) => {
    void gdAnimate(el, [{ opacity: 0 }, { opacity: 1 }], { dur: GD_MS.move }, { reduced });
  });
  useLayoutEffect(
    function fadeInOnReveal() {
      if (first.current === shown || ref.current === null) return;
      first.current = shown;
      if (!shown) return;
      fadeIn(ref.current);
    },
    [shown],
  );
  return ref;
};
