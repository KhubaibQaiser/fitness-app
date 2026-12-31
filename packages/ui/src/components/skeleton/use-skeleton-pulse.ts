import { createContext, useContext, useEffect, useState } from 'react';
import { Animated } from 'react-native';
import { useReducedMotion } from '../../motion/use-reduced-motion';

export const PulseContext = createContext<Animated.Value | null>(null);

export const usePulseLoop = (opacity: Animated.Value, active: boolean) => {
  const reduceMotion = useReducedMotion();

  useEffect(
    function syncSkeletonPulse() {
      if (!active) return;
      if (reduceMotion) {
        opacity.setValue(0.65);
        return;
      }
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(opacity, {
            toValue: 0.8,
            duration: 700,
            useNativeDriver: true,
          }),
          Animated.timing(opacity, {
            toValue: 0.45,
            duration: 700,
            useNativeDriver: true,
          }),
        ]),
      );
      loop.start();
      return () => loop.stop();
    },
    [active, opacity, reduceMotion],
  );
};

export const usePulseOpacity = (): Animated.Value => {
  const shared = useContext(PulseContext);
  const [local] = useState(() => new Animated.Value(0.45));
  usePulseLoop(local, shared === null);
  return shared ?? local;
};
