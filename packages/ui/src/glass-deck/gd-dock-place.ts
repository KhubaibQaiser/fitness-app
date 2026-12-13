import { GD_DOCK } from './gd-controls-spec';
import { GD_PRESS_SCALE } from './gd-motion';
import { GD_COMPACT_MIN_PX } from './type-roles';

export type GdDockPlace =
  | { layout: 'phone'; width: number; height: number; bottom: number }
  | { layout: 'sidebar'; width: number; inset: number };

/**
 * The dock's place (9.3) from the window width and the bottom safe area. Phone (under 1024): centred,
 * `min(360, width - 32)` wide, 12 above the safe area. From 1024 it is the sidebar (9.33): 216 wide, 16
 * from the window's left, top and bottom. The switch follows the width only.
 */
export const gdDockPlace = (windowWidth: number, safeBottom: number): GdDockPlace => {
  if (windowWidth < GD_COMPACT_MIN_PX) {
    const { maxWidth, sideMargin, aboveSafeArea, height } = GD_DOCK.phone;
    return {
      layout: 'phone',
      width: Math.min(maxWidth, windowWidth - 2 * sideMargin),
      height,
      bottom: safeBottom + aboveSafeArea,
    };
  }
  const { width, inset } = GD_DOCK.sidebar;
  return { layout: 'sidebar', width, inset };
};

/**
 * Where the dock enters from (9.3, 9.33). The phone dock fades and scales in where it rests and never moves
 * below that place: from lower down it would dip into the strip at the bottom of the viewport that Safari
 * samples for its toolbar band, and Safari keeps the band (ADR-0025, owner ruling 8). The sidebar slides in
 * from 24 to the left.
 */
export const gdDockEntranceFrom = (layout: GdDockPlace['layout']) =>
  layout === 'phone'
    ? { x: 0, y: 0, scale: GD_PRESS_SCALE }
    : { x: -GD_DOCK.entranceOffsetPx, y: 0, scale: 1 };
