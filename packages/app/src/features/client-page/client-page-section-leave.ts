import type { ClientHubTabId } from '../client-detail/client-hub-tabs';

/** The old section's blocks leave first (shared 10.11): 90 ms, 12 px toward the side they leave by. */
export const LEAVE_MS = 90;
const LEAVE_PX = 12;

/**
 * The leave half of a section change: the blocks leave over 90 ms, then `place` runs. A change back to the section
 * already shown (A to B to A inside the leave) has nothing to place, so it cancels the leaving frames itself:
 * React bails out of the same state, and the layout effect that settles them would never run.
 */
export const leave = (o: {
  timer: { current: ReturnType<typeof setTimeout> | null };
  /** 1 when the new section lies after the old one, else -1. */
  dir: number;
  easing: string;
  blocks: () => HTMLElement[];
  reduced: boolean;
  to: ClientHubTabId;
  shown: ClientHubTabId;
  place: () => void;
}) => {
  if (o.reduced) {
    o.place();
    return;
  }
  for (const el of o.blocks())
    el.animate(
      [
        { opacity: 1, transform: 'none' },
        { opacity: 0, transform: `translateX(${-o.dir * LEAVE_PX}px)` },
      ],
      { duration: LEAVE_MS, easing: o.easing, fill: 'forwards' },
    );
  o.timer.current = setTimeout(() => {
    if (o.to === o.shown) {
      o.timer.current = null;
      for (const el of o.blocks()) el.getAnimations().forEach((a) => a.cancel());
      return;
    }
    o.place();
  }, LEAVE_MS);
};
