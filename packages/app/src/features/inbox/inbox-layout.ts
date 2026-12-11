import {
  GD_SHELL,
  GD_STATUS_BAR_GAP,
  gdBreakpoint,
  type GdBreakpoint,
  type GdListLayout,
} from '@gymos/ui';

/** The Inbox column's box per width (design.md 3.1 to 3.5; desktop in the sidebar shell, shared 9.33). */
export type InboxLayout = {
  bp: GdBreakpoint;
  list: GdListLayout;
  top: number;
  start: number;
  width: number;
  /** The head: the title row, its 12 px bottom padding on the phone included. */
  headHeight: number;
  /** Under the offline pill (5.2). */
  offlineGap: number;
  /** Under the list: clear of the dock on the phone. */
  padBottom: number;
  /** Waiting rows while loading (state 1). */
  waitingRows: number;
};

const PHONE_MAX = 520;
const GUTTER = 16;
/** The designer's column (3.2, O263), from the sidebar shell's content edge (O281). */
const COLUMN = 680;

export const inboxLayout = (
  windowWidth: number,
  safeTop: number,
  safeBottom: number,
  contentStart: number = GD_SHELL.pad.start,
): InboxLayout => {
  const bp = gdBreakpoint(windowWidth);
  if (bp === 'phone') {
    const frame = Math.min(windowWidth, PHONE_MAX);
    return {
      bp,
      list: 'phone',
      top: safeTop + GD_STATUS_BAR_GAP + 12,
      start: (windowWidth - frame) / 2 + GUTTER,
      width: frame - 2 * GUTTER,
      headHeight: 52,
      offlineGap: 12,
      padBottom: safeBottom + 96,
      waitingRows: 6,
    };
  }
  return {
    bp,
    list: 'desktop',
    top: GD_SHELL.pad.top,
    start: contentStart,
    width: Math.min(COLUMN, windowWidth - contentStart - GD_SHELL.pad.end),
    headHeight: GD_SHELL.headerHeight,
    offlineGap: 8,
    padBottom: GD_SHELL.pad.bottom,
    waitingRows: 7,
  };
};

/** The chips' and "Mark all read"'s size per width (5.3). */
export const inboxPlateSizing = (windowWidth: number) =>
  windowWidth < 360
    ? { size: 12, chipPadX: 8, gap: 4, markPad: [6, 8] as const }
    : windowWidth < 1024
      ? { size: 13, chipPadX: 12, gap: 6, markPad: [8, 12] as const }
      : { size: windowWidth < 1280 ? 13 : 14, chipPadX: 14, gap: 6, markPad: [10, 14] as const };
