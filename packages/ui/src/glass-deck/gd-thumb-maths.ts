export type ThumbBox = { x: number; y: number; width: number; height: number };

export type ThumbPlace = { opacity: 0 | 1; x: number; y: number; width: number; height: number };

const HIDDEN: ThumbPlace = { opacity: 0, x: 0, y: 0, width: 0, height: 0 };

/**
 * Where a segmented control's thumb stands (9.1), as an offset from the track's inline-start edge, which
 * is where the thumb is anchored. `active` is the active button's box measured from the track's left edge
 * (`onLayout`, `offsetLeft`); `rtl` mirrors it, since a right-to-left track anchors at the right. Nothing
 * active: hidden (opacity 0).
 */
export const thumbPlace = (
  active: ThumbBox | null,
  trackWidth: number,
  rtl: boolean,
): ThumbPlace =>
  active === null
    ? HIDDEN
    : {
        ...active,
        x: rtl ? -(trackWidth - active.x - active.width) : active.x,
        opacity: 1,
      };

/** The key of the active item: the one `value` names, or null when it names none. */
export const activeKey = (keys: readonly string[], value: string | null): string | null =>
  value !== null && keys.includes(value) ? value : null;
