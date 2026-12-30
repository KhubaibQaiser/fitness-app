/**
 * Motion tokens, "Pressed, not bounced" (ADR-0020; docs/revamp/reference/motion.md §3).
 * Mirrored as `--motion-*` CSS variables in apps/web/app/globals.css; tokens.test.ts keeps the two equal.
 */

/** Milliseconds. Exits run at the next size down (`base` exits at `fast`). */
export const duration = {
  instant: 80,
  fast: 140,
  base: 220,
  slow: 320,
  draw: 600,
  stamp: 520,
  reducedFade: 120,
} as const;

export type DurationToken = keyof typeof duration;

/** Cubic-bezier control points `[x1, y1, x2, y2]`, the same four numbers on web and in Reanimated. */
export const easing = {
  standard: [0.2, 0, 0, 1],
  emphasized: [0.3, 0, 0, 1],
  exit: [0.3, 0, 0.8, 0.15],
  ink: [0.16, 1, 0.3, 1],
  linear: [0, 0, 1, 1],
} as const;

export type EasingToken = keyof typeof easing;

/**
 * Reanimated `withSpring` configs. `mass` is explicit because Reanimated 4's default is 4.
 * Web has no gesture velocity to carry, so it uses a curve instead: `snappy` is `base` +
 * `emphasized`, `soft` is `slow` + `emphasized` (both overshoot under 1%).
 */
export const spring = {
  snappy: { stiffness: 520, damping: 40, mass: 1 },
  soft: { stiffness: 260, damping: 30, mass: 1 },
} as const;

/** First view of a list only: 30 ms per item, at most 5 steps (150 ms in all). */
export const stagger = { step: 30, maxSteps: 5 } as const;

/** Pixels. */
export const distance = { nudge: 2, rise: 8, shift: 24, travel: 32 } as const;

/** List rows get a background tint instead; scaling a full-width row looks wobbly. */
export const pressScale = { button: 0.97, card: 0.98 } as const;

/**
 * The reduced-motion "this changed" wash: an instant value swap plus a colour that fades out.
 * Proposed for the owner's approval in the F4 demo. Not volt (D1) and not the brand: the aqua wash,
 * which exists in every theme.
 */
export const highlight = { duration: 900, color: 'accentAquaWash' } as const;

const formatEasing = (points: (typeof easing)[EasingToken]): string =>
  `cubic-bezier(${points.join(', ')})`;

export const cssEasing = (name: EasingToken): string => formatEasing(easing[name]);

export const staggerDelay = (index: number): number =>
  Math.min(stagger.maxSteps, Math.max(0, Math.floor(index))) * stagger.step;

/** The `--motion-*` variables globals.css must declare on `:root`. */
export const motionCssVariables = (): Record<string, string> => ({
  ...Object.fromEntries<string>(
    Object.entries(duration).map(([name, ms]) => [`--motion-duration-${name}`, `${ms}ms`]),
  ),
  ...Object.fromEntries<string>(
    Object.entries(easing).map(([name, points]) => [
      `--motion-easing-${name}`,
      formatEasing(points),
    ]),
  ),
  ...Object.fromEntries<string>(
    Object.entries(distance).map(([name, px]) => [`--motion-distance-${name}`, `${px}px`]),
  ),
  '--motion-stagger-step': `${stagger.step}ms`,
  '--motion-press-scale-button': `${pressScale.button}`,
  '--motion-press-scale-card': `${pressScale.card}`,
  '--motion-highlight-duration': `${highlight.duration}ms`,
});

/**
 * The overrides under `prefers-reduced-motion: reduce`. Movement goes to zero; opacity and colour
 * keep a 120 ms fade, so feedback still reads. The highlight keeps its 900 ms because it is colour only.
 */
export const reducedMotionCssVariables = (): Record<string, string> => ({
  ...Object.fromEntries<string>(
    Object.keys(duration).map((name) => [`--motion-duration-${name}`, `${duration.reducedFade}ms`]),
  ),
  ...Object.fromEntries<string>(
    Object.keys(distance).map((name) => [`--motion-distance-${name}`, '0px']),
  ),
  '--motion-stagger-step': '0ms',
  '--motion-press-scale-button': '1',
  '--motion-press-scale-card': '1',
});
