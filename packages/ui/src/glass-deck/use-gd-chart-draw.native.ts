import { useEffect, useMemo, type ComponentRef, type Ref } from 'react';
import type { View, ViewProps } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { Path } from 'react-native-svg';
import { useReducedMotion } from '../motion/use-reduced-motion';
import type { GdChartParts } from './gd-chart-layers';
import {
  GD_CHART,
  gdChartPixels,
  gdChartPoints,
  gdPolylineLength,
  type GdWeighIn,
} from './gd-chart-maths';
import { GD_BEZIER } from './gd-motion';
import { useBoxSize } from './use-box-size';

const AnimatedPath = Animated.createAnimatedComponent(Path);

/**
 * Native draw-in (9.18, designers' notes) of the data layer only (the axes stay at rest, O313): the line's `strokeDashoffset` runs from its length to 0 over 520 ms on
 * `out` after 120 ms; the area and the end dot fade with it (the doc leaves their native values open, point 30).
 * Reduced motion, and an `instant` chart, show the finished chart at once.
 */
export const useGdChartDraw = (
  weighIns: readonly GdWeighIn[],
  drawn: boolean,
  instant = false,
  delayMs: number = GD_CHART.drawDelayMs,
  // The web clip's reach under the plot; native draws the layers in place, with no clip.
  _below = 0,
) => {
  const { size, onLayout } = useBoxSize();
  const reduced = useReducedMotion();
  const still = reduced || instant;
  const progress = useSharedValue(still ? 1 : 0);
  const length = useMemo(
    () =>
      size === null || weighIns.length < GD_CHART.minPoints
        ? 0
        : gdPolylineLength(
            gdChartPixels(gdChartPoints(weighIns.map((w) => w.kg)), size.width, size.height),
          ),
    [weighIns, size],
  );
  useEffect(() => {
    if (still) {
      progress.value = 1;
      return;
    }
    progress.value = drawn
      ? withDelay(
          delayMs,
          withTiming(1, { duration: GD_CHART.drawMs, easing: Easing.bezier(...GD_BEZIER.out) }),
        )
      : 0;
  }, [drawn, still, progress, delayMs]);
  const lineAnimated = useAnimatedProps(
    () => ({ strokeDashoffset: length * (1 - progress.value) }),
    [length],
  );
  const areaAnimated = useAnimatedProps(() => ({ opacity: progress.value }));
  const dotStyle = useAnimatedStyle(() => ({ opacity: progress.value }));
  const parts: GdChartParts = {
    Line: AnimatedPath as NonNullable<GdChartParts['Line']>,
    lineProps: { animatedProps: lineAnimated, strokeDasharray: `${length}` },
    Area: AnimatedPath as NonNullable<GdChartParts['Area']>,
    areaProps: { animatedProps: areaAnimated },
    Dot: Animated.View,
    dotStyle: dotStyle as ViewProps['style'],
  };
  return {
    size,
    onLayout,
    plotRef: undefined as Ref<ComponentRef<typeof View>> | undefined,
    plotStyle: {},
    parts,
  };
};
