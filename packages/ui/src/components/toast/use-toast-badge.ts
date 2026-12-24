import { useLayoutEffect, useRef } from 'react';
import type { TamaguiElement } from 'tamagui';
import { gdAnimate } from '../../glass-deck/gd-anim';
import { GD_MS } from '../../glass-deck/gd-motion';
import { gdSpringEasing } from '../../glass-deck/gd-spring-curve';
import { useReducedMotion } from '../../motion/use-reduced-motion';
import { TOAST_MOTION } from '../toast-layout';

export const useToastBadge = () => {
  const reduced = useReducedMotion();
  const ref = useRef<TamaguiElement>(null);
  useLayoutEffect(() => {
    if (!(ref.current instanceof HTMLElement)) return;
    void gdAnimate(
      ref.current,
      [
        { transform: `scale(${TOAST_MOTION.badgeFrom})`, opacity: 0 },
        { transform: 'none', opacity: 1 },
      ],
      { dur: GD_MS.ui, delay: TOAST_MOTION.badgeDelayMs, ease: gdSpringEasing('control') },
      { reduced },
    );
  }, []);
  return ref;
};
