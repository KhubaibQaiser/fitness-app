import { useLayoutEffect, useRef, type ComponentRef } from 'react';
import type { View } from 'react-native';
import { useReducedMotion } from '../../motion/use-reduced-motion';
import { gdAnimate } from '../gd-anim';
import { GD_CHART, type GdWeighIn } from '../gd-chart-maths';
import { cssBezier, GD_BEZIER } from '../gd-motion';
import { useBoxSize } from '../use-box-size';
import type { GdChartParts } from './components/gd-chart-layers';

const pad = GD_CHART.clipPad;

/**
 * Web draw-in (9.18): when `drawn` turns true the data layer (not the axes, O313) is revealed left to right, a clip-path from
 * `inset(-12px 100% -12px -12px)` to `inset(-12px)` over 520 ms on `out`, after 120 ms. Until then it is
 * not shown. Reduced motion has no wipe: the chart shows at once (10.6), and so does an `instant` chart. The measured size feeds the layers.
 * `below` widens the clip under the plot for what is drawn there (Progress's weave, client page 5.8).
 */
export const useGdChartDraw = (
  _weighIns: readonly GdWeighIn[],
  drawn: boolean,
  instant = false,
  delayMs: number = GD_CHART.drawDelayMs,
  below = 0,
) => {
  const { size, onLayout } = useBoxSize();
  const reduced = useReducedMotion();
  // React Native Web's View ref is the DOM node, which Web Animations need.
  const plotRef = useRef<ComponentRef<typeof View>>(null);
  const wasDrawn = useRef(false);
  useLayoutEffect(
    function animateOnDraw() {
      const start = drawn && !wasDrawn.current;
      wasDrawn.current = drawn;
      const el = plotRef.current;
      if (!start || reduced || instant || !(el instanceof HTMLElement)) return;
      const bottom = pad + below;
      void gdAnimate(
        el,
        [
          { clipPath: `inset(-${pad}px 100% -${bottom}px -${pad}px)` },
          { clipPath: `inset(-${pad}px -${pad}px -${bottom}px -${pad}px)` },
        ],
        {
          dur: GD_CHART.drawMs,
          delay: delayMs,
          ease: cssBezier(GD_BEZIER.out),
          fill: 'backwards',
        },
        { reduced },
      );
    },
    [drawn, reduced, instant, below, delayMs],
  );
  const parts: GdChartParts = {};
  return { size, onLayout, plotRef, plotStyle: { opacity: drawn || reduced ? 1 : 0 }, parts };
};
