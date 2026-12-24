import {
  GD_LIST,
  GD_SHELL,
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
  offlineHeight: number;
  /** Under the list: clear of the dock on the phone. */
  padBottom: number;
  /** Waiting rows while the first page loads (state 1). */
  loadingRows: number;
};

const PHONE_MAX = 520;
const GUTTER = 16;
/** Desktop, in the sidebar shell (shared 9.33): the column starts at the content's left edge, 248. */
const COLUMN_WIDTH = { compact: 304, desktop: 356 } as const;

export const clientsLayout = (
  windowWidth: number,
  windowHeight: number,
  safeTop: number,
  safeBottom: number,
  contentStart: number = GD_SHELL.pad.start,
  /** Native pins it to the phone (O409 Q2, `clients-platform.native.ts`). */
  bp: GdBreakpoint = gdBreakpoint(windowWidth),
): ClientsLayout => {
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
      offlineHeight: 0,
      padBottom: safeBottom + 96,
      loadingRows: 9,
    };
  }
  return {
    bp,
    list: 'desktop',
    top: GD_SHELL.pad.top,
    start: contentStart,
    width: COLUMN_WIDTH[bp],
    height: Math.max(0, windowHeight - GD_SHELL.pad.top),
    // The page header's block (9.33): the 48/52 title at its top, as Today's.
    titleHeight: GD_SHELL.headerHeight,
    offlineHeight: 0,
    padBottom: GD_SHELL.pad.bottom,
    loadingRows: 12,
  };
};

/**
 * The title row's height as drawn (5.1). On the phone a first run hides "New client", and the row falls from
 * the button's 40 + 12 to its 48 minimum, so the title sits 2 px higher.
 */
export const clientsTitleHeight = (l: ClientsLayout, button: boolean): number =>
  l.list === 'phone' && !button ? 48 : l.titleHeight;

const plateTop = (l: ClientsLayout): number => l.titleHeight + l.offlineHeight;

const headHeight = (l: ClientsLayout): number => plateTop(l) + gdPlateHeight();

/** Where the tray starts below the column's top: under the head and the shared gap below the plate (B12). */
const trayStart = (l: ClientsLayout): number => headHeight(l) + GD_LIST.tray.gapBelowPlate;

/**
 * Desktop (ruled 2026-12-10, as Today's rail): the title row and the plate stay, and the tray
 * scrolls in a box of its own under them, `padBottom` clear of the window's bottom. `top` is from the column's
 * top. Under 1024 there is no box (null): the whole column scrolls.
 */
export const clientsTrayBox = (l: ClientsLayout): { top: number; height: number } | null => {
  if (l.list !== 'desktop') return null;
  const top = trayStart(l);
  return { top, height: Math.max(0, l.height - top - l.padBottom) };
};

/** The scrubber's strip on desktop: the tray's box less this at each end (the 16 the shared strip keeps). */
const SCRUB_INSET = 16;
export const clientsScrubStrip = (l: ClientsLayout): { top: number; height: number } | null => {
  const box = clientsTrayBox(l);
  return box === null
    ? null
    : { top: box.top + SCRUB_INSET, height: Math.max(0, box.height - 2 * SCRUB_INSET) };
};

/** Where the tray starts in its scroller: at its top on desktop; under the title row, the plate and its gap on the phone. */
export const clientsTrayTop = (l: ClientsLayout): number =>
  l.list === 'desktop' ? 0 : trayStart(l);

/** Where a new result set starts: the tray's top on desktop; on the phone the title scrolled away, the plate still pinned. */
export const clientsResetTop = (l: ClientsLayout): number =>
  l.list === 'desktop' ? 0 : plateTop(l);

/** Where the first row starts in the scroller. */
export const clientsListTop = (l: ClientsLayout): number => clientsTrayTop(l) + GD_LIST.tray.padY;

/**
 * The scroll offset that brings row `index` into view for an arrow key (section 4), or null when it already is:
 * on the phone the plate's height + 16 clear above it and the list's bottom padding + 8 below; on desktop, where
 * nothing overlaps the tray's box, the tray's own 8 px padding above and below.
 */
export const clientsScrollFor = (
  index: number,
  l: ClientsLayout,
  scrollTop: number,
  clientHeight: number,
): number | null => {
  const h = gdRowHeight(l.list);
  const rowTop = clientsListTop(l) + index * h;
  const desktop = l.list === 'desktop';
  const above = desktop ? GD_LIST.tray.padY : gdPlateHeight() + 16;
  const below = desktop ? GD_LIST.tray.padY : l.padBottom + 8;
  if (rowTop - above < scrollTop) return Math.max(0, rowTop - above);
  if (rowTop + h + below > scrollTop + clientHeight) return rowTop + h + below - clientHeight;
  return null;
};

/**
 * Desktop: the box beside the column that the client's page takes (client page design.md 3.2, its stylesheet's
 * `DESKTOP`), in window coordinates: after the column and a gap (32, compact 24), level with the plate, at most
 * 900 wide, 24 clear of the bottom. With no page open, "No client selected" is centred in it. Null under 1024.
 */
export type ClientsPaneBox = { top: number; start: number; width: number; height: number };

const PANE = { gap: { compact: 24, desktop: 32 }, maxWidth: 900, bottom: 24 } as const;

export const clientsPaneBox = (
  l: ClientsLayout,
  windowWidth: number,
  windowHeight: number,
): ClientsPaneBox | null => {
  if (l.bp === 'phone') return null;
  const gap = PANE.gap[l.bp];
  const start = l.start + l.width + gap;
  const top = l.top + l.titleHeight;
  return {
    top,
    start,
    width: Math.max(0, Math.min(PANE.maxWidth, windowWidth - start - gap)),
    height: Math.max(0, windowHeight - top - PANE.bottom),
  };
};
