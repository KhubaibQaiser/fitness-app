'use client';

import { useEffect, useLayoutEffect, useRef } from 'react';
import { useReducedMotion } from '../../motion/use-reduced-motion';
import { gdAnimate } from '../gd-anim';
import { rollWebAnimations, type RollDir } from './gd-roll-maths';

// Before paint, so the old and new figures never show overlapped for a frame; the server has no layout effect.
const useBeforePaint = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/** Web roll (10.4): plays the old figure out and the new one in when `count` changes and there is an old figure (`rolling`). */
export const useGdRollMotion = (count: number, rolling: boolean, dir: RollDir) => {
  const reduced = useReducedMotion();
  const incoming = useRef<HTMLSpanElement>(null);
  const outgoing = useRef<HTMLSpanElement>(null);
  const played = useRef(count);
  useBeforePaint(() => {
    // Only a new change (`count`) starts a roll; a re-render for `reduced` or `dir` alone does not.
    if (played.current === count) return;
    played.current = count;
    if (!rolling || !incoming.current || !outgoing.current) return;
    const { out, in: arrive } = rollWebAnimations(dir);
    void gdAnimate(outgoing.current, out.keyframes, out, { reduced });
    void gdAnimate(incoming.current, arrive.keyframes, arrive, { reduced });
  }, [count, rolling, dir, reduced]);
  return { incoming, outgoing };
};
