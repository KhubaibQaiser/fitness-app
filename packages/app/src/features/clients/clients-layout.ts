import {
  GD_LIST,
  gdBreakpoint,
  gdPlateHeight,
  gdRowHeight,
  type GdBreakpoint,
  type GdListLayout,
} from '@gymos/ui';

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
      height: Math.max(0, windowHeight - top),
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
    height: Math.max(0, windowHeight - 24),
    titleHeight: 64,
    padBottom: 24,
    loadingRows: 12,
  };
};

/**
 * The title row's height as drawn (5.1). On the phone a first run hides "New client", and the row falls from
 * the button's 40 + 12 to its 48 minimum, so the title sits 2 px higher.
 */
export const clientsTitleHeight = (l: ClientsLayout, button: boolean): number =>
  l.list === 'phone' && !button ? 48 : l.titleHeight;

/** The sort line's height (5.3). */
export const CLIENTS_SORT_LINE = 52;

/** Where the tray starts in the scroller: under the title row, the plate and the sort line. */
export const clientsTrayTop = (l: ClientsLayout): number =>
  l.titleHeight + gdPlateHeight() + CLIENTS_SORT_LINE;

/** Where the first row starts in the scroller. */
export const clientsListTop = (l: ClientsLayout): number => clientsTrayTop(l) + GD_LIST.tray.padY;

/**
 * The scroll offset that brings row `index` into view for an arrow key (section 4), or null when it already is:
 * the plate's height + 16 clear above it, and 32 (desktop) or the list's bottom padding + 8 (phone) below.
 */
export const clientsScrollFor = (
  index: number,
  l: ClientsLayout,
  scrollTop: number,
  clientHeight: number,
): number | null => {
  const h = gdRowHeight(l.list);
  const rowTop = clientsListTop(l) + index * h;
  const above = gdPlateHeight() + 16;
  const below = l.list === 'desktop' ? 32 : l.padBottom + 8;
  if (rowTop - above < scrollTop) return Math.max(0, rowTop - above);
  if (rowTop + h + below > scrollTop + clientHeight) return rowTop + h + below - clientHeight;
  return null;
};
