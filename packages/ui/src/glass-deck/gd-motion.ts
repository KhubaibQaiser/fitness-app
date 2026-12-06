/**
 * Glass Deck motion constants (shared design.md section 10). One file so the web curves and the native
 * configs read from the same numbers; `gd-motion.test.ts` compares them with the doc's tables.
 */

/**
 * The three springs, mass 1 (the doc's `linear()` function assumes it). Reanimated's own default mass is 4
 * and `withSpring({stiffness, damping})` as the doc writes it would inherit that, so `mass` is explicit.
 */
export const GD_SPRINGS = {
  control: { stiffness: 380, damping: 32, mass: 1 },
  layout: { stiffness: 260, damping: 28, mass: 1 },
  turn: { stiffness: 240, damping: 24, mass: 1 },
} as const;
export type GdSpringName = keyof typeof GD_SPRINGS;

/** Milliseconds (10.2), at the slow-motion factor `k = 1`. */
export const GD_MS = {
  press: 80,
  fade: 140,
  move: 240,
  ui: 390,
  release: 420,
  card: 440,
  arrive: 300,
  rollOut: 200,
  rollIn: 260,
  reduced: 120,
} as const;

/** Cubic-bezier control points, the same four numbers in CSS and `Easing.bezier`. */
export const GD_BEZIER = {
  /** The card spring `sp-card`: one small overshoot. */
  card: [0.3, 1.4, 0.5, 1],
  /** The CSS `out`: ring arc, stroke width, chart wipe, done check, sheet in. */
  out: [0.16, 1, 0.3, 1],
  /** The script's `OUT`: script animations by default, the count roll in. */
  scriptOut: [0.22, 1, 0.36, 1],
  /** The script's `IN`: the count roll out, the sheet closing. */
  scriptIn: [0.5, 0, 0.9, 0.4],
  /** CSS `ease`, what a transition with no timing function runs on. */
  ease: [0.25, 0.1, 0.25, 1],
  /** CSS `ease-out`, the press in. */
  easeOut: [0, 0, 0.58, 1],
  /** `linear()` is not supported: the control spring's stand-in (10.1). */
  controlFallback: [0.3, 1.3, 0.55, 1],
} as const;
export type GdBezier = readonly [number, number, number, number];

export const cssBezier = (p: GdBezier): string => `cubic-bezier(${p.join(',')})`;

/** Press (10.3, 9.2). */
export const GD_PRESS_SCALE = 0.96;
export const GD_PRESS_REDUCED_OPACITY = 0.8;

/** Entrances (10.5): new arrivals fade and scale in from this. */
export const GD_ARRIVE_FROM_SCALE = 0.5;

/** The roll travels this share of the figure's height (10.4). */
export const GD_ROLL_TRAVEL = 0.8;

/** Slow motion multiplies a duration; the prototype's 5x control sets it to 5, the app keeps 1. */
export const scaleMs = (ms: number, k = 1): number => ms * k;
