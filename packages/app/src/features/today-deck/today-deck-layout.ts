import { GD_SHELL, gdBreakpoint, gdShellGutter, type GdBreakpoint } from '@gymos/ui';

/**
 * Today's boxes per width (design.md 2.1, 2.4 and, from 1024, 2.5 in the sidebar shell), from the prototype's grid. The screen lays out with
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

export const deckInset = (cardsBehind: number) => STACK.peek * cardsBehind + 8;

/** The width bands a turned card does not survive a move between (2.5): under 1024, the two panes to 1167, three panes. */
export type DeckBand = 'phone' | 'two' | 'three';

export type DeckLayout = {
  /** The type band: the phone; from 1024 `compact` only while the card is under 440 wide (1168 to 1263), else `desktop`. */
  bp: GdBreakpoint;
  phone: boolean;
  /** The card turns over to show the detail: the phone, and the two panes of 1024 to 1167 (2.5). */
  turns: boolean;
  band: DeckBand;
  /** The week group: the phone's; `header` 52 px beside the title (1024 to 1167); `compact` 88; `desktop` 120. */
  week: 'phone' | 'header' | 'compact' | 'desktop';
  /** The filter tabs are under 340 wide and take the compact form (2.5). */
  tabsCompact: boolean;
  /** Phone: the column, at most 520 wide and centred. Desktop: the whole window. */
  width: number;
  height: number;
  pad: { top: number; end: number; bottom: number; start: number };
  /** Desktop columns: the queue (start), the detail (end; 0 with two panes), the gutter. */
  cols: { start: number; end: number; gap: number };
  /** Desktop: the ring's diameter; phone 44. */
  ring: number;
  /** Desktop: where the deck starts below the stage's top; the card's height (`--ch`). */
  top: number;
  ch: number;
  cardsBehind: 0 | 1 | 2;
  minHeight: number;
  /** The card's width; on desktop the stage is the card's own column, so they are one number. */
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
/** From here the detail has its own pane; under it the card turns over (2.5). */
const THREE_PANES_MIN = 1168;
const CARD_MAX = 440;
const DETAIL_MAX = 400;
const CARD_KEEPS_REASON = 261;
const CARD_KEEPS_GRAPH = 288;
const CARD_SCROLLED = 340;
const PHONE_ROW = { header: 56, tabs: 44, tokens: 68, foot: 8, actions: 62, dock: 84 };
const PHONE_ROWS = Object.values(PHONE_ROW).reduce((sum, row) => sum + row, 0);

const phoneStack = (room: number) => {
  const cardsBehind = ([2, 1, 0] as const).find((n) => room - deckInset(n) >= CARD_KEEPS_GRAPH);
  return cardsBehind === undefined
    ? { cardsBehind: 2 as const, stage: deckInset(2) + CARD_SCROLLED }
    : { cardsBehind, stage: room };
};

const cardHeight = (room: number) => (room < CARD_KEEPS_REASON ? CARD_SCROLLED : room);

export const deckLayout = (
  windowWidth: number,
  windowHeight: number,
  safeBottom: number,
  contentStart: number = GD_SHELL.pad.start,
): DeckLayout => {
  const bp = gdBreakpoint(windowWidth);
  if (bp === 'phone') {
    const width = Math.min(windowWidth, PHONE_MAX);
    const { cardsBehind, stage } = phoneStack(windowHeight - PHONE_ROWS - safeBottom);
    return {
      bp,
      phone: true,
      turns: true,
      band: 'phone',
      week: 'phone',
      tabsCompact: false,
      width,
      height: windowHeight,
      pad: { top: 0, end: 0, bottom: safeBottom + 84, start: 0 },
      cols: { start: 0, end: 0, gap: 0 },
      ring: 44,
      top: deckInset(cardsBehind),
      ch: 0,
      cardsBehind,
      minHeight: PHONE_ROWS + safeBottom + stage,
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
  // 2.5's grid, as numbers. `--gap`, `--top` (the 76 px header + 16, the tabs' 52, 12), `--ch`.
  const gap = gdShellGutter(windowWidth);
  const pad = { ...GD_SHELL.pad, start: contentStart };
  const top = GD_SHELL.headerHeight + 80;
  const clamp = (lo: number, v: number, hi: number) => Math.min(Math.max(v, lo), hi);
  const twoPanes = windowWidth < THREE_PANES_MIN;
  // `--cw`: what the three panes share. The card takes what is left after the narrowest queue (272) and
  // detail (256) until it is 440; then those two grow together until the queue is 372; then the detail
  // alone, which stops at 400 (O283: the rest is open sky).
  const cw = windowWidth - pad.start - pad.end - 2 * gap;
  const cardWidth = twoPanes ? CARD_MAX : clamp(344, cw - 528, CARD_MAX);
  const queue = twoPanes
    ? clamp(272, windowWidth - pad.start - pad.end - CARD_MAX - gap, 372)
    : clamp(272, (cw - 968) / 2 + 272, 372);
  const detail = twoPanes
    ? 0
    : Math.min(DETAIL_MAX, windowWidth - pad.start - pad.end - queue - cardWidth - 2 * gap);
  const compact = cardWidth < CARD_MAX;
  const rows = top + 128;
  const room = cardHeight(windowHeight - rows);
  return {
    bp: compact ? 'compact' : 'desktop',
    phone: false,
    turns: twoPanes,
    band: twoPanes ? 'two' : 'three',
    week: twoPanes ? 'header' : windowWidth < GD_SHELL.wideMinPx ? 'compact' : 'desktop',
    tabsCompact: queue < 340,
    width: windowWidth,
    height: windowHeight,
    pad,
    cols: { start: queue, end: detail, gap },
    ring: twoPanes ? 52 : windowWidth < GD_SHELL.wideMinPx ? 88 : 120,
    top,
    ch: Math.min(620, room),
    cardsBehind: 2,
    minHeight: rows + room,
    cardWidth,
    stageWidth: cardWidth,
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
