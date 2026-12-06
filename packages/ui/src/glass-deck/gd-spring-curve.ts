import { cssBezier, GD_BEZIER, GD_SPRINGS, type GdSpringName } from './gd-motion';

export type SpringCurve = {
  /** 41 samples of the spring's position, 0 to 1, evenly spaced over `durationMs`. The last is exactly 1. */
  points: number[];
  /** When the spring has settled within .002 of 1, in ms. */
  durationMs: number;
  /** The highest position past 1, as a fraction (.011 is 1.1%). */
  overshoot: number;
};

/**
 * The prototype's `spring(k, c)` (today.html, line 623; doc 10.1): a damped spring of mass 1, sampled
 * into 41 points. `end` is the last t (steps of .004 s, up to 1.5 s) where the distance to 1 exceeds .002,
 * plus .004. Under-damped only (damping below 2 sqrt(stiffness)), as the doc's three are.
 */
export const sampleSpring = (stiffness: number, damping: number): SpringCurve => {
  const w0 = Math.sqrt(stiffness);
  const z = damping / (2 * w0);
  if (z >= 1)
    throw new Error(`sampleSpring: damping ${damping} is not under-damped for ${stiffness}`);
  const wd = w0 * Math.sqrt(1 - z * z);
  const f = (t: number) =>
    1 - Math.exp(-z * w0 * t) * (Math.cos(wd * t) + ((z * w0) / wd) * Math.sin(wd * t));
  let end = 0;
  let peak = 0;
  for (let t = 0; t < 1.5; t += 0.004) {
    if (Math.abs(1 - f(t)) > 0.002) end = t;
    peak = Math.max(peak, f(t) - 1);
  }
  end += 0.004;
  const points = Array.from({ length: 41 }, (_, i) => +f((end * i) / 40).toFixed(4));
  points[40] = 1;
  return { points, durationMs: Math.round(end * 1000), overshoot: peak };
};

/** The CSS `linear()` timing function for a sampled spring. */
export const springLinearCss = (curve: SpringCurve): string => `linear(${curve.points.join(',')})`;

const CURVES = {
  control: sampleSpring(GD_SPRINGS.control.stiffness, GD_SPRINGS.control.damping),
  layout: sampleSpring(GD_SPRINGS.layout.stiffness, GD_SPRINGS.layout.damping),
  turn: sampleSpring(GD_SPRINGS.turn.stiffness, GD_SPRINGS.turn.damping),
} satisfies Record<GdSpringName, SpringCurve>;

export const gdSpringCurve = (name: GdSpringName): SpringCurve => CURVES[name];

/**
 * The timing function a web animation of `name` runs on: its `linear()` curve, or where the browser has no
 * `linear()` the doc's fallback bezier. The server has no `CSS`; it answers `linear()` and a browser that
 * lacks it is the rare case where the client's first style differs.
 */
export const gdSpringEasing = (name: GdSpringName): string =>
  typeof CSS !== 'undefined' && !CSS.supports('transition-timing-function', 'linear(0,1)')
    ? cssBezier(GD_BEZIER.controlFallback)
    : springLinearCss(CURVES[name]);
