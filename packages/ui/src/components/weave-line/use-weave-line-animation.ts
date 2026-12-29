'use client';

import { useEffect, useRef, useState } from 'react';
import { Animated } from 'react-native';
import { useReducedMotion } from '../../motion/use-reduced-motion';

export type WeaveLineMode = 'splash' | 'loading' | 'idle' | 'lost-signal';

const DRAW_MS = 1200;
const PULSE_MS = 900;

const easeOutCubic = (t: number): number => 1 - (1 - t) ** 3;

export const useWeaveLineAnimation = (mode: WeaveLineMode) => {
  const reduceMotion = useReducedMotion();
  const drawSplash = mode === 'splash' && !reduceMotion;
  const [drawn, setDrawn] = useState(1);
  const pulse = useRef(new Animated.Value(1)).current;

  // Splash: the threads draw themselves in once.
  useEffect(
    function animateSplashDraw() {
      if (!drawSplash) {
        setDrawn(1);
        return;
      }
      setDrawn(0);
      let frame: number | null = null;
      const start = Date.now();
      const tick = () => {
        const elapsed = Math.min(1, (Date.now() - start) / DRAW_MS);
        setDrawn(easeOutCubic(elapsed));
        if (elapsed < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
      return () => {
        if (frame !== null) cancelAnimationFrame(frame);
      };
    },
    [drawSplash],
  );

  // Loading: the whole weave pulses, so per-side vividness still reads through.
  useEffect(
    function animateLoadingPulse() {
      if (mode !== 'loading' || reduceMotion) {
        pulse.setValue(1);
        return;
      }
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(pulse, { toValue: 0.45, duration: PULSE_MS, useNativeDriver: true }),
          Animated.timing(pulse, { toValue: 1, duration: PULSE_MS, useNativeDriver: true }),
        ]),
      );
      loop.start();
      return () => loop.stop();
    },
    [mode, pulse, reduceMotion],
  );

  return { drawn, drawSplash, pulse };
};
