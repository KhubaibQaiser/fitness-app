import { useEffect, useRef } from 'react';
import { gdAnimate } from '../gd-anim';
import { cssBezier, GD_BEZIER } from '../gd-motion';
import { GD_RING_MOTION, gdRingSegments } from '../gd-ring-maths';

const sum = (ms: number[]) => ms.reduce((a, x) => a + x, 0);

/**
 * Web bump and bloom (9.5): when `bump` counts up, the ring scales 1 to 1.16 (hero 1.04) and back and its
 * bloom fades to .85 and out, the `out` curve on each segment (10.10). Put the refs on the ring's element and
 * on the bloom's. Reduced motion skips both (10.6: CSS animations are off).
 */
export const useGdRingBump = (bump: number, hero: boolean, reduced: boolean) => {
  const ring = useRef<HTMLElement>(null);
  const bloom = useRef<HTMLElement>(null);
  const played = useRef(bump);
  useEffect(
    function playRingBump() {
      if (bump === played.current) return;
      played.current = bump;
      if (reduced || ring.current === null || bloom.current === null) return;
      const easing = cssBezier(GD_BEZIER.out);
      const m = hero ? GD_RING_MOTION.heroBump : GD_RING_MOTION.bump;
      const b = hero ? GD_RING_MOTION.heroBloom : GD_RING_MOTION.bloom;
      const seg = gdRingSegments(hero);
      const mode = { reduced };
      void gdAnimate(
        ring.current,
        [
          { transform: 'scale(1)', easing },
          { transform: `scale(${m.scale})`, offset: m.offsets[1], easing },
          { transform: 'scale(1)' },
        ],
        { dur: sum(seg.bump), ease: 'linear', fill: 'none' },
        mode,
      );
      void gdAnimate(
        bloom.current,
        [{ opacity: 0, easing }, { opacity: b.peak, offset: b.offsets[1], easing }, { opacity: 0 }],
        { dur: sum(seg.bloom), ease: 'linear', fill: 'none' },
        mode,
      );
    },
    [bump, reduced, hero],
  );
  return { ring, bloom };
};
