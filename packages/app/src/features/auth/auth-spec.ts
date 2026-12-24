import type { TextStyle } from 'react-native';
import { gdFontFace, type GdBreakpoint } from '@gymos/ui';

/** Auth's own numbers (auth design.md sections 3, 5 and 7). The shared form parts' numbers are `GD_FORM`. */
export const AUTH = {
  /** Phone column (3.1): 520 at most, 16 px gutters, the brand inset 8 more, 24 under the panel. */
  phone: { maxWidth: 520, gutter: 16, brandInset: 8, bottom: 24, panelTop: 20, sentenceTop: 4 },
  /** Where the brand starts on the phone: `clamp(16px, 14dvh, 140px)` below the safe area. */
  atop: { min: 16, share: 0.14, max: 140 },
  /** The fit rule never brings the column closer than this to the top (section 4). */
  fitFloor: 24,
  /** Desktop pair (3.3) and compact desktop (3.4). */
  desktop: { brand: 372, panel: 440, gap: 56, padding: 32, sentenceTop: 16, sentenceMin: 88 },
  compact: { brand: 320, panel: 400, gap: 40, padding: 32, sentenceTop: 16, sentenceMin: 72 },
  notice: { radius: 16, padY: 12, padX: 16, gap: 12, referenceTop: 2 },
  humanCheck: {
    label: "Check that you're a person",
    radius: 16,
    marginY: 8,
    flexible: { width: '100%', height: 65 },
    compact: { width: 150, height: 140 },
  },
  info: { gap: 8, padTop: 8, padX: 16, padBottom: 4, iconTop: 2 },
  link: { minHeight: 44, padX: 8, radius: 12, gap: 6, hoverMs: 140 },
  forgotRow: { marginY: -4, marginX: 4 },
  rememberRow: { marginY: -4, marginStart: 8, marginEnd: 4 },
  rememberCheck: { box: 24, radius: 8, edge: 1.5, dash: 22, gap: 10, minHeight: 44 },
  forgetEmail: { end: 6, top: 6, inputPadEnd: 96 },
  footer: { minHeight: 48, top: 4, padEnd: 4, padStart: 16, padStartLink: 4, gap: 8 },
  skeleton: {
    well: { padY: 10, padX: 16, label: { width: 64, height: 12 } },
    link: { width: 112, height: 12, margin: 12 },
    footer: { width: '56%', height: 12, top: 22, x: 16, bottom: 18 },
  },
  /** The theme toggle (5.6, O252): one round button whose glass disc is 44 px, the touch target's least size. */
  theme: { seat: 44 },
  /** Loading (7.1, O200): the skeleton shows only after 150 ms without the screen, then at least 400 ms. */
  load: { showAfterMs: 150, holdMs: 400, crossfadeMs: 240, staggerMs: 20 },
  /** After success the route changes (7.8): 400 ms, 700 after a reset so the sentence can be read. */
  leaveMs: { default: 400, reset: 700 },
  /**
   * How long the screen may still be there after the session began. The session replaces the auth screen; if
   * it has not by then, the route change failed somewhere no catch can see (inside the router), and the form
   * opens again.
   */
  leaveGiveUpMs: 8000,
  entrance: { rise: 8, dealY: '46%', dealScale: 0.94 },
  sentence: { outMs: 100, rise: 8 },
} as const;

/** Weight 650 is a string React Native's `fontWeight` type does not list (see `gdText`). */
type Metrics = TextStyle & { fontSize: number; lineHeight: number };
const ui = (weight: 400 | 500 | 650, size: number, line: number) =>
  ({ ...gdFontFace('ui', weight), fontSize: size, lineHeight: line }) as unknown as Metrics;
const display = (size: number, line: number, tracking: number) =>
  ({
    ...gdFontFace('display', 650),
    fontSize: size,
    lineHeight: line,
    letterSpacing: tracking * size,
  }) as unknown as Metrics;

/** Auth's type (5.1, 5.4 to 5.6). The fields, the button and the code digits are the shared roles. */
export const authType = (breakpoint: GdBreakpoint) => ({
  wordmark: breakpoint === 'phone' ? display(24, 28, -0.02) : display(20, 24, -0.02),
  sentence:
    breakpoint === 'phone'
      ? ui(400, 16, 24)
      : breakpoint === 'compact'
        ? display(32, 36, -0.025)
        : display(40, 44, -0.025),
  /** Notice, info line, footer text. */
  line: ui(400, 14, 20),
  lineStrong: ui(500, 14, 20),
  reference: ui(400, 12, 16),
  link: ui(500, 14, 20),
  linkStrong: ui(650, 14, 20),
});

/** The phone's `atop` for a window height (the doc's `dvh` is the window less the safe areas on native). */
export const authTop = (height: number): number =>
  Math.min(AUTH.atop.max, Math.max(AUTH.atop.min, AUTH.atop.share * height));

/**
 * The phone fit rule (section 4): when the column is taller than the window, the top padding gives way,
 * never below 24 px, so the whole form and its button stay in view. `top` is safe-top plus `atop`.
 */
export const authFitTop = ({
  top,
  column,
  window,
  floor = AUTH.fitFloor,
}: {
  top: number;
  /** The column's full height at the unfitted padding. */
  column: number;
  window: number;
  /** The least top padding: the doc's 24, below the safe area where there is one. */
  floor?: number;
}): number => {
  const over = column - window;
  return over > 0 ? Math.max(Math.min(floor, top), top - over) : top;
};

/**
 * How far the theme toggle sits from the window's top and right edges, safe areas not counted: the layout's
 * own gutter, 16 on the phone layouts and 32 on the desktop pair's (3.1, 3.3, 3.4).
 */
export const authThemeInset = (breakpoint: GdBreakpoint): number =>
  breakpoint === 'phone'
    ? AUTH.phone.gutter
    : breakpoint === 'compact'
      ? AUTH.compact.padding
      : AUTH.desktop.padding;

/**
 * What the panel holds while the screen loads (7.1, O200): `hold` keeps the skeleton's size without showing
 * it for the first 150 ms; `skeleton` shows it, for at least 400 ms once shown; `form` is the form.
 */
export const authLoadPhase = ({
  ready,
  elapsedMs,
  shownAtMs,
}: {
  ready: boolean;
  elapsedMs: number;
  /** When the skeleton became visible, or null if it never has. */
  shownAtMs: number | null;
}): 'hold' | 'skeleton' | 'form' => {
  if (shownAtMs === null)
    return ready ? 'form' : elapsedMs >= AUTH.load.showAfterMs ? 'skeleton' : 'hold';
  return ready && elapsedMs - shownAtMs >= AUTH.load.holdMs ? 'form' : 'skeleton';
};

/**
 * Whether a shown skeleton fades out over the arriving form (7.1) or is simply replaced by it, as under
 * reduced motion (7.10). A skeleton never shown has nothing to fade.
 */
export const authSkeletonFades = (shown: boolean, reduced: boolean): boolean => shown && !reduced;

/**
 * The easing of the brand's ride (open point 16): the layout spring's sampled curve with its small overshoot
 * cut off, so a ride up to the fit floor never takes the brand past it. A browser without
 * `linear()` gets the shared stand-in curve.
 */
export const authRideEasing = (
  points: readonly number[],
  linearSupported: boolean,
  fallback: string,
): string =>
  linearSupported ? `linear(${points.map((p) => Math.min(1, p)).join(',')})` : fallback;
