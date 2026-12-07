import { gdBreakpoint, type GdBreakpoint } from '@gymos/ui';

/**
 * Today's boxes per width (design.md 2.1 to 2.4), from the prototype's grid. The screen lays out with
 * these numbers instead of CSS grid, so the same maths serves the native build.
 */

export const STACK = {
  /** One step back: 36 px up and 5.5% smaller, scaled from the top centre. */
  peek: 36,
  shrink: 0.055,
  /** Cards kept: the top and three behind. */
  kept: 4,
  /** The deal starts each card at 46% down and 94%. */
  dealY: 0.46,
  dealScale: 0.94,
  dealStepMs: 70,
  cardRadius: 28,
} as const;

/** A card's transform at depth `d` (the card's own height is the reference for the deal's 46%). */
export const depthTransform = (d: number): string =>
  `translateY(${-STACK.peek * d}px) scale(${1 - STACK.shrink * d})`;

export type DeckLayout = {
  bp: GdBreakpoint;
  phone: boolean;
  /** Phone: the column, at most 520 wide and centred. Desktop: the whole window. */
  width: number;
  height: number;
  pad: { top: number; end: number; bottom: number; start: number };
  /** Desktop columns: start, end, gap. */
  cols: { start: number; end: number; gap: number };
  /** Desktop: the ring's diameter; phone 44. */
  ring: number;
  /** Desktop: where the deck starts below the stage's top; the card's height (`--ch`). */
  top: number;
  ch: number;
  /** The card's width on desktop (`min(440, column - 48)`), the stage column's width. */
  cardWidth: number;
  stageWidth: number;
  /** Padding inside the card's front. */
  cardPad: number;
  skipWidth: number;
  skipIconOnly: boolean;
  /** The hero ring's diameter, `min(208 | 224, 26dvh)`. */
  hero: number;
  narrow: boolean;
  tiny: boolean;
};

const PHONE_MAX = 520;

export const deckLayout = (
  windowWidth: number,
  windowHeight: number,
  safeBottom: number,
): DeckLayout => {
  const bp = gdBreakpoint(windowWidth);
  if (bp === 'phone') {
    const width = Math.min(windowWidth, PHONE_MAX);
    return {
      bp,
      phone: true,
      width,
      height: windowHeight,
      pad: { top: 0, end: 0, bottom: safeBottom + 84, start: 0 },
      cols: { start: 0, end: 0, gap: 0 },
      ring: 44,
      top: STACK.peek * 2 + 8,
      ch: 0,
      cardWidth: width - 32,
      stageWidth: width,
      cardPad: 24,
      skipWidth: 84,
      skipIconOnly: false,
      hero: Math.min(208, windowHeight * 0.26),
      narrow: windowWidth < 400,
      tiny: windowWidth < 375,
    };
  }
  const compact = bp === 'compact';
  const pad = compact
    ? { top: 24, end: 24, bottom: 24, start: 120 }
    : { top: 24, end: 32, bottom: 24, start: 136 };
  const cols = compact ? { start: 272, end: 256, gap: 16 } : { start: 372, end: 356, gap: 24 };
  const top = compact ? 196 : 136;
  const stageWidth = windowWidth - pad.start - pad.end - cols.start - cols.end - cols.gap * 2;
  return {
    bp,
    phone: false,
    width: windowWidth,
    height: windowHeight,
    pad,
    cols,
    ring: compact ? 88 : 120,
    top,
    ch: Math.min(620, windowHeight - top - 128),
    cardWidth: Math.min(440, stageWidth - 48),
    stageWidth,
    cardPad: compact ? 24 : 32,
    skipWidth: compact ? 56 : 96,
    skipIconOnly: compact,
    hero: Math.min(224, windowHeight * 0.26),
    narrow: false,
    tiny: false,
  };
};

/** Short cards drop lines by the card's own height (design.md 3.6, 3.7; container queries on the web file). */
export const shortCard = (h: number) => ({
  noNote: h <= 340,
  noReason: h <= 260,
  backNoSecondNote: h <= 500,
  backThreeWeighIns: h <= 410,
  backNoPlan: h <= 390,
  backNoNotes: h <= 310,
});
