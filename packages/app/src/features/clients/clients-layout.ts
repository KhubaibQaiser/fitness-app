import { gdBreakpoint, type GdBreakpoint, type GdListLayout } from '@gymos/ui';

/** The roster column's box per width (design.md 3.1 to 3.5), as numbers so native lays out the same. */
export type ClientsLayout = {
  bp: GdBreakpoint;
  list: GdListLayout;
  /** The column: from the window's top and start edge. It runs to the window's bottom. */
  top: number;
  start: number;
  width: number;
  height: number;
  /** The title row, its 12 px bottom padding on the phone included. */
  titleHeight: number;
  /** Under the list: clear of the dock on the phone. */
  padBottom: number;
  /** Waiting rows while the first page loads (state 1). */
  loadingRows: number;
};

const PHONE_MAX = 520;
const GUTTER = 16;
const COLUMN = {
  compact: { start: 128, width: 304 },
  desktop: { start: 144, width: 356 },
} as const;

export const clientsLayout = (
  windowWidth: number,
  windowHeight: number,
  safeTop: number,
  safeBottom: number,
): ClientsLayout => {
  const bp = gdBreakpoint(windowWidth);
  if (bp === 'phone') {
    const frame = Math.min(windowWidth, PHONE_MAX);
    const top = safeTop + 12;
    return {
      bp,
      list: 'phone',
      top,
      start: (windowWidth - frame) / 2 + GUTTER,
      width: frame - 2 * GUTTER,
      height: windowHeight - top,
      titleHeight: 52,
      padBottom: safeBottom + 96,
      loadingRows: 9,
    };
  }
  return {
    bp,
    list: 'desktop',
    top: 24,
    ...COLUMN[bp],
    height: windowHeight - 24,
    titleHeight: 64,
    padBottom: 24,
    loadingRows: 12,
  };
};
