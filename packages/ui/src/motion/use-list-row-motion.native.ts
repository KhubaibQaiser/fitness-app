'use client';

import { useMemo } from 'react';
import {
  Easing,
  FadeOut,
  ReduceMotion,
  withTiming,
  type LayoutAnimation,
  type LayoutAnimationsValues,
} from 'react-native-reanimated';
import { listRowTiming } from './list-row-timing';
import { easing } from './tokens';
import { useReducedMotion } from './use-reduced-motion';

type Curve = readonly [number, number, number, number];

const bezier = ([x1, y1, x2, y2]: Curve) => Easing.bezier(x1, y1, x2, y2);

/**
 * A row that moves slides from where it was with a translateY (FLIP), so no frame animates its height:
 * a row that grows takes its new height at once while the rows below slide down to make room.
 */
const slideFrom =
  (ms: number, [x1, y1, x2, y2]: Curve) =>
  (values: LayoutAnimationsValues): LayoutAnimation => {
    'worklet';
    return {
      initialValues: { transform: [{ translateY: values.currentOriginY - values.targetOriginY }] },
      animations: {
        transform: [
          { translateY: withTiming(0, { duration: ms, easing: Easing.bezier(x1, y1, x2, y2) }) },
        ],
      },
    };
  };

/** Native list-row motion from `listRowTiming`: the leaving row's fade, and the slide (none under reduced motion). */
export const useListRowMotion = () => {
  const reduced = useReducedMotion();
  return useMemo(() => {
    const { exit, move } = listRowTiming(reduced);
    return {
      exiting: FadeOut.duration(exit.ms)
        .easing(bezier(easing[exit.easing]))
        .reduceMotion(ReduceMotion.Never),
      layout: move ? slideFrom(move.ms, easing[move.easing]) : undefined,
    };
  }, [reduced]);
};
