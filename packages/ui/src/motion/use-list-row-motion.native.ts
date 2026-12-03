'use client';

import { useMemo } from 'react';
import {
  Easing,
  FadeOut,
  LinearTransition,
  ReduceMotion,
  useAnimatedStyle,
  withTiming,
  type LayoutAnimation,
  type LayoutAnimationsValues,
} from 'react-native-reanimated';
import { listRowTiming } from './list-row-timing';
import { easing } from './tokens';
import { useListRowExit } from './use-list-row-exit';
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

/**
 * A `leaving` row's fade in place, at `fast` with exit easing (120 ms under reduced motion), and `onExited`
 * once it has played, so the caller removes the row only then and the move follows the exit.
 */
export const useListRowLeave = (leaving: boolean, onExited?: () => void) => {
  const { exit } = listRowTiming(useReducedMotion());
  useListRowExit(leaving, exit.ms, onExited);
  const [x1, y1, x2, y2] = easing[exit.easing];
  return useAnimatedStyle(
    () => ({
      opacity: withTiming(leaving ? 0 : 1, {
        duration: exit.ms,
        easing: Easing.bezier(x1, y1, x2, y2),
        reduceMotion: ReduceMotion.Never,
      }),
    }),
    [leaving, exit.ms],
  );
};

/** The `RowGroup` card's layout transition: its frame closes up with the rows at `base` (none under reduced motion). */
export const useGroupLayout = () => {
  const reduced = useReducedMotion();
  return useMemo(() => {
    const { move } = listRowTiming(reduced);
    return move
      ? LinearTransition.duration(move.ms)
          .easing(bezier(easing[move.easing]))
          .reduceMotion(ReduceMotion.Never)
      : undefined;
  }, [reduced]);
};

/** The hairline above a row that becomes first fades out with the move, at `base` (it snaps under reduced motion). */
export const useGroupLineFade = () => {
  const reduced = useReducedMotion();
  return useMemo(() => {
    const { move } = listRowTiming(reduced);
    return move
      ? FadeOut.duration(move.ms)
          .easing(bezier(easing[move.easing]))
          .reduceMotion(ReduceMotion.Never)
      : undefined;
  }, [reduced]);
};

/** Native list-row motion from `listRowTiming`: a removed row's fade, and the slide (none under reduced motion). */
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
