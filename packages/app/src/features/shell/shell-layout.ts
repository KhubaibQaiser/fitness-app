import { DESKTOP_RANGE_MIN_PX, TABLET_RANGE_MIN_PX } from '@gymos/ui';

export type WebShellNav = 'bar' | 'sidebar';

/**
 * The web shell's navigation for a window (F6 requirement 6, O71): the bottom bar below the tablet
 * range, the sidebar from the desktop range, and inside the tablet range the window's shape picks:
 * the bar when it is at least as tall as it is wide (CSS `orientation: portrait`), the sidebar otherwise.
 */
export const webShellNav = (width: number, height: number): WebShellNav => {
  if (width < TABLET_RANGE_MIN_PX) return 'bar';
  if (width >= DESKTOP_RANGE_MIN_PX) return 'sidebar';
  return height >= width ? 'bar' : 'sidebar';
};

/** Android's own tablet line (`sw600dp`): a device whose shorter side reaches it is a tablet. */
export const TABLET_MIN_SHORT_SIDE_DP = 600;

/**
 * Phones stay portrait and tablets rotate (O8). O8 and the spec name no orientation number: the
 * 744 px range picks the shell's layout from the window, not whether a device may rotate, so a
 * 600 to 743 dp Android tablet rotates and draws the phone shell until it is 744 wide. Android
 * applies this at runtime (Android 16 may ignore the lock on large screens anyway).
 */
export const locksPortrait = (screenWidth: number, screenHeight: number): boolean =>
  Math.min(screenWidth, screenHeight) < TABLET_MIN_SHORT_SIDE_DP;

// The 0.02 px gap matches tamagui.config's ranges, so a fractional width (page zoom) can't fall between.
/** Phone widths on web: the phone top bar draws the title, and AppScreen pins its header. */
export const BELOW_TABLET = `(max-width: ${TABLET_RANGE_MIN_PX - 0.02}px)`;
const TABLET_PORTRAIT = `(min-width: ${TABLET_RANGE_MIN_PX}px) and (max-width: ${DESKTOP_RANGE_MIN_PX - 0.02}px) and (orientation: portrait)`;

/** `webShellNav(...) === 'bar'` as a media query, so the server HTML picks the same shell as the client. */
export const BAR_MEDIA = `${BELOW_TABLET}, ${TABLET_PORTRAIT}`;
/** The palette and the desktop top bar's search start at the tablet range (O71). */
export const PALETTE_MEDIA = `(min-width: ${TABLET_RANGE_MIN_PX}px)`;
