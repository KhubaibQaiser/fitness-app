'use client';

import { useLayoutEffect, useRef, type ComponentRef } from 'react';
import type { View } from 'react-native';
import { useReducedMotion } from '@gymos/ui';

/**
 * A ref for a part that moves once as it appears: `run` gets its node before the first paint while `on`
 * holds (the notice's rise, the skeleton's fade over the arriving form).
 */
export const useAuthArrive = (run: (node: unknown, reduced: boolean) => void, on = true) => {
  const reduced = useReducedMotion();
  const box = useRef<ComponentRef<typeof View>>(null);
  useLayoutEffect(
    function animateAuthPartOnArrival() {
      if (on) run(box.current, reduced);
    },
    [run, on, reduced],
  );
  return box;
};
