import { useEffectEvent, useLayoutEffect, useRef } from 'react';
import type { TamaguiElement } from 'tamagui';
import { useReducedMotion } from '../../motion/use-reduced-motion';
import { gdAnimate } from '../gd-anim';
import { GD_MS } from '../gd-motion';
import { gdSpringEasing } from '../gd-spring-curve';
import { GD_DISC_GROW } from './gd-status-disc-props';

export const useGdStatusDisc = () => {
  const reduced = useReducedMotion();
  const ref = useRef<TamaguiElement>(null);
  const startDisc = useEffectEvent(() => {
    if (!(ref.current instanceof HTMLElement)) return;
    void gdAnimate(
      ref.current,
      [
        { transform: `scale(${GD_DISC_GROW.from})`, opacity: 0 },
        { transform: 'none', opacity: 1 },
      ],
      { dur: GD_MS.ui, delay: GD_DISC_GROW.delayMs, ease: gdSpringEasing('control') },
      { reduced },
    );
  });

  useLayoutEffect(function playDiscOnMount() {
    startDisc();
  }, []);
  return ref;
};
