import type { GdListLayout, GdRowKind } from './gd-list-logic';

/**
 * The scrubber's numbers and maths (shared design.md 9.19), as data and pure functions, so the part holds none of
 * its own and `gd-scrub-maths.test.ts` can compare each with the doc.
 */
export const GD_SCRUB = {
  strip: {
    width: 28,
    /** 8 px past the list column's right edge, into the gutter. */
    end: -8,
    zIndex: 6,
    /** Phone: from under the pinned plate to above the dock (`bottom` is this plus the bottom safe area). Desktop: 16. */
    phone: { top: 104, bottom: 92 },
    desktop: { top: 108, bottom: 16 },
  },
  /** `top: 0` in the strip (`.scrub i`); the bubble's `top: 4` centres it on the thumb. */
  thumb: { top: 0, end: 3, width: 4, dragWidth: 6, height: 44, radius: 3, opacity: 0.8, ms: 140 },
  bubble: {
    end: 20,
    top: 4,
    height: 36,
    padX: 14,
    radius: 18,
    hiddenScale: 0.8,
    fadeMs: 140,
    scaleMs: 390,
  },
  show: { minViewports: 2.5, fadeMs: 240, hideAfterMs: 1400 },
} as const;

/** The thumb's travel is the strip's height minus 52 (the thumb's 44 and 4 on each side); a press centres it, 26 in. */
const TRACK_INSET = 52;
const JUMP_HALF = TRACK_INSET / 2;
/** The bubble names the row 120 px below the scroller's top, so it reads the row under the finger's eye line. */
const WORD_OFFSET = 120;

export type GdScrubRange = { scrollHeight: number; clientHeight: number; stripHeight: number };

/** Where the strip sits and how tall it is: the column's height less its insets (636 at 390x844, 852 at 1440x1000). */
export const gdScrubStrip = (layout: GdListLayout, columnHeight: number, safeBottom: number) => {
  const { top, bottom } = GD_SCRUB.strip[layout];
  return { top, height: columnHeight - top - bottom - (layout === 'phone' ? safeBottom : 0) };
};

/** Only a list longer than 2.5 viewports gets a scrubber. */
export const gdScrubEnabled = (rows: number, rowHeight: number, clientHeight: number): boolean =>
  rows * rowHeight > GD_SCRUB.show.minViewports * clientHeight;

export const gdScrubTrack = (stripHeight: number): number => stripHeight - TRACK_INSET;

const rangeOf = ({ scrollHeight, clientHeight }: GdScrubRange): number =>
  Math.max(0, scrollHeight - clientHeight);

/** The thumb's and the bubble's `translateY`. */
export const gdScrubThumbY = (scrollTop: number, r: GdScrubRange): number => {
  const range = rangeOf(r);
  return range === 0 ? 0 : (scrollTop / range) * gdScrubTrack(r.stripHeight);
};

/** Whether a press at `y` (from the strip's top) is on the thumb: it starts at the top (`.scrub i{top:0}`) and is 44 tall. */
export const gdScrubOnThumb = (y: number, thumbY: number): boolean =>
  y >= thumbY && y <= thumbY + GD_SCRUB.thumb.height;

const clampTop = (top: number, r: GdScrubRange): number => Math.min(rangeOf(r), Math.max(0, top));

/** Dragging the thumb: the list follows by `dy` over the track, held inside the list. */
export const gdScrubDragTop = (startTop: number, dy: number, r: GdScrubRange): number =>
  clampTop(startTop + (dy / gdScrubTrack(r.stripHeight)) * rangeOf(r), r);

/** Pressing the strip off the thumb: `y` is measured from the strip's top. The list jumps there, then follows. */
export const gdScrubJumpTop = (y: number, r: GdScrubRange): number =>
  clampTop(((y - JUMP_HALF) / gdScrubTrack(r.stripHeight)) * rangeOf(r), r);

/** The row the bubble names. */
export const gdScrubRow = (
  scrollTop: number,
  listTop: number,
  rowHeight: number,
  count: number,
): number => {
  if (count < 1) throw new Error(`gdScrubRow: no rows (${count})`);
  const row = Math.floor((scrollTop - listTop + WORD_OFFSET) / rowHeight);
  return Math.min(count - 1, Math.max(0, row));
};

const STATUS_WORDS: Record<GdRowKind, string> = {
  flag: 'Red flag',
  overdue: 'Overdue',
  off: 'Off track',
  due: 'Due',
  new: 'New',
  ok: 'On track',
};

/** The bubble's word: the row's status word in urgency order, the first letter of its name in name order. */
export const gdScrubWord = (row: {
  order: 'urgency' | 'name';
  kind: GdRowKind;
  name: string;
}): string =>
  row.order === 'urgency' ? STATUS_WORDS[row.kind] : row.name.slice(0, 1).toUpperCase();
