import { GD_BEZIER, GD_MS } from './gd-motion';
import { GD_RADIUS } from './radii';

/**
 * The numbers of the form parts (shared design.md sections 9.10 to 9.15 and 10.8), as data, so the
 * components hold none of their own and `gd-form-spec.test.ts` can compare each with the doc.
 */
export const GD_FORM = {
  /** 9.10: one sheet of mid glass that holds a form. */
  panel: {
    radius: 28,
    padding: 12,
    gap: 8,
    /** Changing what the panel holds: the old content out, the new in from the other side. */
    exchange: { outMs: 100, slidePx: 16, inDelayMs: 100 },
    /** Under reduced motion the exchange is a cut and the new content fades in. */
    reducedInMs: GD_MS.reduced,
  },
  /** 9.11: the field well with its label inside. */
  field: {
    height: 56,
    radius: GD_RADIUS.well,
    labelStart: 16,
    labelTop: 8,
    inputPadding: { top: 26, horizontal: 16, bottom: 6 },
    helperPadding: { top: 4, horizontal: 16 },
    wellMs: GD_MS.move,
    labelMs: GD_MS.fade,
    focusRing: 2,
    focusRingOffset: -2,
    asterisk: { char: '*', gap: 3, weight: 600 },
    error: {
      iconSize: 16,
      iconStroke: 2.2,
      iconTop: 2,
      gap: 6,
      /** The well's error edge: `flag` at this percent of its own alpha. */
      edgePercent: 62,
      arriveFromY: -4,
      arriveMs: GD_MS.move,
      arriveBezier: GD_BEZIER.scriptOut,
    },
  },
  /** 9.12: the password reveal. */
  reveal: {
    size: 44,
    end: 4,
    top: 6,
    radius: 12,
    /** The input keeps this much padding on the end so text never runs under the button. */
    inputPadEnd: 52,
    slashLength: 22,
    slashMs: GD_MS.move,
    slashBezier: GD_BEZIER.out,
    labels: { hidden: 'Show password', shown: 'Hide password' },
  },
  /** 9.13: six cells over one input. */
  cells: {
    count: 6,
    gap: 8,
    height: 56,
    radius: 12,
    labelTop: 2,
    topPadding: 24,
    /** Over iOS's zoom threshold. */
    inputFontSize: 16,
    input: { inputMode: 'numeric', autoComplete: 'one-time-code' },
    caret: { width: 1.5, height: 24, radius: 1, blinkMs: 1100 },
    digitFromScale: 0.5,
    /** Digits that land together arrive this far apart, left to right. */
    staggerMs: 28,
  },
  /** 9.14: the primary while it waits and on success. */
  go: {
    /** On top of the panel's gap. */
    extraTop: 4,
    band: {
      widthPercent: 55,
      angle: 100,
      midStopPercent: 48,
      fromPercent: -110,
      toPercent: 290,
      ms: 1100,
      bezier: [0.4, 0, 0.2, 1],
    },
    labelShiftPx: 14,
    labelMs: GD_MS.ui,
    arrowFadeMs: GD_MS.fade,
    labelOutMs: GD_MS.fade,
    reducedOpacity: 0.8,
    check: {
      size: 24,
      stroke: 2.4,
      dash: 30,
      ms: GD_MS.move,
      delayMs: GD_MS.fade,
      bezier: GD_BEZIER.out,
    },
  },
  /** 9.15: one shake on a wrong answer. */
  shake: { steps: [0, -6, 5, -3, 2, 0], ms: 360, bezier: [0.3, 0.7, 0.4, 1] },
} as const;

/** The reveal's eye (9.12): the doc's own shapes, the slash last. */
export const GD_REVEAL_EYE = {
  eye: '<path d="M2.500 12c2.200-4.200 5.400-6.500 9.500-6.500s7.300 2.300 9.500 6.500c-2.200 4.200-5.400 6.500-9.500 6.500S4.700 16.200 2.500 12z"/>',
  pupil: '<circle cx="12" cy="12" r="3"/>',
  slash: '<path class="sl" d="M4.500 4.500l15 15"/>',
} as const;
