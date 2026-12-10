import type { ThumbBox } from '@gymos/ui';

type DomBox = { offsetLeft: number; offsetTop: number; offsetWidth: number; offsetHeight: number };
type DomTrack = { offsetWidth: number; querySelectorAll: (selector: string) => ArrayLike<DomBox> };

const isDomTrack = (el: unknown): el is DomTrack =>
  typeof el === 'object' &&
  el !== null &&
  typeof (el as Partial<DomTrack>).querySelectorAll === 'function';

/**
 * A segmented control's track width and its buttons' boxes, read from the DOM at once (web). `onLayout`
 * answers a frame late, and for that frame the thumb would be drawn where the last layout had it (the
 * sidebar's first frame after the window crosses 1024). Null where there is no DOM (native measures through
 * `onLayout` alone) or the buttons are not all there yet.
 */
export const gdSegmentBoxes = (
  track: unknown,
  keys: readonly string[],
): { width: number; boxes: Record<string, ThumbBox> } | null => {
  if (!isDomTrack(track)) return null;
  const buttons = Array.from(track.querySelectorAll('[role=button]'));
  if (buttons.length !== keys.length) return null;
  const boxes: Record<string, ThumbBox> = {};
  keys.forEach((key, i) => {
    const b = buttons[i];
    if (b !== undefined)
      boxes[key] = {
        x: b.offsetLeft,
        y: b.offsetTop,
        width: b.offsetWidth,
        height: b.offsetHeight,
      };
  });
  return { width: track.offsetWidth, boxes };
};

export const sameBoxes = (a: Record<string, ThumbBox>, b: Record<string, ThumbBox>): boolean => {
  const keys = Object.keys(b);
  return (
    keys.length === Object.keys(a).length &&
    keys.every((k) => {
      const p = a[k];
      const q = b[k];
      return p?.x === q?.x && p?.y === q?.y && p?.width === q?.width && p?.height === q?.height;
    })
  );
};
