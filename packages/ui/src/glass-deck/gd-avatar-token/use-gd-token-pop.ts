import { useEffect, useRef } from 'react';
import { gdAnimate } from '../gd-anim';
import { gdSpringEasing } from '../gd-spring-curve';
import { GD_TOKEN, gdPopSegments } from './gd-avatar-logic';

/**
 * Web pop (9.4): when `pop` counts up, scale 1 to 1.16 to 1 over 420 ms with the control spring's curve on each
 * keyframe segment (10.10). Put the returned ref on the token's outer element. Reduced motion skips it.
 */
export const useGdTokenPop = (pop: number, reduced: boolean) => {
  const ref = useRef<HTMLElement>(null);
  const popped = useRef(pop);
  useEffect(
    function playTokenPop() {
      if (pop === popped.current) return;
      popped.current = pop;
      const el = ref.current;
      if (el === null) return;
      const easing = gdSpringEasing('control');
      const [up, back] = gdPopSegments();
      void gdAnimate(
        el,
        [
          { transform: 'scale(1)', easing },
          { transform: `scale(${GD_TOKEN.popScale})`, offset: GD_TOKEN.popOffsets[1], easing },
          { transform: 'scale(1)' },
        ],
        { dur: (up ?? 0) + (back ?? 0), ease: 'linear', fill: 'none' },
        { reduced },
      );
    },
    [pop, reduced],
  );
  return ref;
};
