import type { GdListLayout } from './gd-list-logic';
import { GD_SPRINGS } from './gd-motion';

/**
 * The open-client move's numbers and maths (shared design.md 9.20), as tested data. The screen measures its boxes
 * and drives one card's four insets and radius on the layout spring; these say where it goes and how its content
 * and card fade on the way. Position and size move, never `scale`, so the glass never distorts.
 */
export const GD_OPEN_MOVE = {
  /** 492 ms (stiffness 260, damping 28). */
  spring: GD_SPRINGS.layout,
  radius: { row: 20, page: 28 },
  /** The list column fades out on open, and back in on back. */
  listFadeMs: 240,
  reducedOpenFadeMs: 120,
  /** The phone's lens waits under the row after back, after the move (ms). */
  lensWaitMs: 700,
  lensWaitReducedMs: 900,
  moveMs: 492,
  page: {
    phone: { sideMargin: 16, aboveSafeTop: 8, aboveSafeBottom: 92 },
    desktop: { maxWidth: 900, bottom: 24 },
  },
} as const;

export type GdInsets = { top: number; start: number; end: number; bottom: number };
export type GdStage = { width: number; height: number };
export type GdMoveDirection = 'open' | 'back';
export type GdFade = { offset: number; opacity: number }[];

/** Where the page ends up, as insets of its stage. The desktop page keeps its `top` and runs `max(0, stage - 900)` short of the right. */
export const gdMovePageBox = (
  layout: GdListLayout,
  stage: GdStage,
  safe: { top: number; bottom: number },
  restingTop: number,
): GdInsets => {
  if (layout === 'phone') {
    const p = GD_OPEN_MOVE.page.phone;
    return {
      top: safe.top + p.aboveSafeTop,
      start: p.sideMargin,
      end: p.sideMargin,
      bottom: safe.bottom + p.aboveSafeBottom,
    };
  }
  const d = GD_OPEN_MOVE.page.desktop;
  return {
    top: restingTop,
    start: 0,
    end: Math.max(0, stage.width - d.maxWidth),
    bottom: d.bottom,
  };
};

/**
 * A measured box (a row, or the resting card) as insets of the stage, the form the move animates and the same
 * logical form as `gdMovePageBox`. The box is measured from the physical left, so right to left (`rtl`) reads its
 * start from the right edge. Throws for a size that is not a positive number, or a box with a negative or missing one.
 */
export const gdMoveBoxToInsets = (
  box: { x: number; y: number; width: number; height: number },
  stage: GdStage,
  rtl: boolean,
): GdInsets => {
  const positive = (n: number) => Number.isFinite(n) && n > 0;
  if (!positive(stage.width) || !positive(stage.height))
    throw new Error(`gdMoveBoxToInsets: the stage has no size (${stage.width} x ${stage.height})`);
  const sized = (n: number) => Number.isFinite(n) && n >= 0;
  if (
    ![box.x, box.y, box.width, box.height].every(Number.isFinite) ||
    !sized(box.width) ||
    !sized(box.height)
  )
    throw new Error(`gdMoveBoxToInsets: bad box ${JSON.stringify(box)}`);
  const left = box.x;
  const right = stage.width - box.x - box.width;
  return {
    top: box.y,
    start: rtl ? right : left,
    end: rtl ? left : right,
    bottom: stage.height - box.y - box.height,
  };
};

/**
 * The opacity of the page's content and of the card itself across the move (`linear`, 492 ms). Phone open: the
 * content fades in by 35%. Phone back: the content out by 45%, the card holds to 75% and fades onto the lens.
 * Desktop: neither fades. `null` means the element keeps opacity 1.
 */
export const gdMoveFrames = (
  direction: GdMoveDirection,
  layout: GdListLayout,
): { content: GdFade | null; card: GdFade | null } => {
  if (layout === 'desktop') return { content: null, card: null };
  if (direction === 'open')
    return {
      content: [
        { offset: 0, opacity: 0 },
        { offset: 0.35, opacity: 1 },
        { offset: 1, opacity: 1 },
      ],
      card: null,
    };
  return {
    content: [
      { offset: 0, opacity: 1 },
      { offset: 0.45, opacity: 0 },
      { offset: 1, opacity: 0 },
    ],
    card: [
      { offset: 0, opacity: 1 },
      { offset: 0.75, opacity: 1 },
      { offset: 1, opacity: 0 },
    ],
  };
};

/** How long the phone's lens shows under the row after back; the desktop's selection needs none. */
export const gdMoveLensHoldMs = (layout: GdListLayout, reduced: boolean): number =>
  layout === 'desktop'
    ? 0
    : reduced
      ? GD_OPEN_MOVE.lensWaitReducedMs
      : GD_OPEN_MOVE.moveMs + GD_OPEN_MOVE.lensWaitMs;
