import { GD_DOCK } from './gd-controls-spec';
import { GD_COMPACT_MIN_PX, GD_DESKTOP_MIN_PX } from './type-roles';

export type GdDockPlace =
  | { layout: 'phone'; width: number; height: number; bottom: number }
  | { layout: 'desktop'; width: number; height: number; start: number };

/**
 * The dock's place (9.3) from the window width and the bottom safe area. Phone (under 1024): centred,
 * `min(360, width - 32)` wide, 12 above the safe area. Desktop: 84 wide, 28 from the left edge (16 from
 * 1024 to 1279), centred vertically by the caller.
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
  const { width, edge, edgeCompact, height } = GD_DOCK.desktop;
  return {
    layout: 'desktop',
    width,
    height,
    start: windowWidth < GD_DESKTOP_MIN_PX ? edgeCompact : edge,
  };
};

/** The offset the dock enters from (9.3): up 24 on the phone, left 24 on desktop. */
export const gdDockEntranceFrom = (layout: GdDockPlace['layout']) =>
  layout === 'phone'
    ? { x: 0, y: GD_DOCK.entranceOffsetPx }
    : { x: -GD_DOCK.entranceOffsetPx, y: 0 };
