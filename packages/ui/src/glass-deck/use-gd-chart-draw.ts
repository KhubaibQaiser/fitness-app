import { useLayoutEffect, useRef, type ComponentRef } from 'react';
import type { View } from 'react-native';
import { useReducedMotion } from '../motion/use-reduced-motion';
import { gdAnimate } from './gd-anim';
import type { GdChartParts } from './gd-chart-layers';
import { GD_CHART, type GdWeighIn } from './gd-chart-maths';
import { cssBezier, GD_BEZIER } from './gd-motion';
import { useBoxSize } from './use-box-size';

const hidden = `inset(-${GD_CHART.clipPad}px 100% -${GD_CHART.clipPad}px -${GD_CHART.clipPad}px)`;
const shown = `inset(-${GD_CHART.clipPad}px)`;

/**
 * Web draw-in (9.18): when `drawn` turns true the data layer (not the axes, O313) is revealed left to right, a clip-path from
 * `inset(-12px 100% -12px -12px)` to `inset(-12px)` over 520 ms on `out`, after 120 ms. Until then it is
 * not shown. Reduced motion has no wipe: the chart shows at once (10.6), and so does an `instant` chart. The measured size feeds the layers.
 */
export const useGdChartDraw = (
  _weighIns: readonly GdWeighIn[],
  drawn: boolean,
  instant = false,
  delayMs: number = GD_CHART.drawDelayMs,
) => {
  const { size, onLayout } = useBoxSize();
  const reduced = useReducedMotion();
  // React Native Web's View ref is the DOM node, which Web Animations need.
  const plotRef = useRef<ComponentRef<typeof View>>(null);
  const was = useRef(false);
  useLayoutEffect(() => {
    const start = drawn && !was.current;
    was.current = drawn;
    const el = plotRef.current as unknown as HTMLElement | null;
    if (!start || reduced || instant || el === null) return;
    void gdAnimate(
      el,
      [{ clipPath: hidden }, { clipPath: shown }],
      {
        dur: GD_CHART.drawMs,
        delay: delayMs,
        ease: cssBezier(GD_BEZIER.out),
        fill: 'backwards',
      },
      { reduced },
    );
  }, [drawn, reduced, instant]);
  const parts: GdChartParts = {};
  return { size, onLayout, plotRef, plotStyle: { opacity: drawn || reduced ? 1 : 0 }, parts };
};
