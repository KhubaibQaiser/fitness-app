import type { GlassLook } from '../../glass/rules';
import type { GdRingSize } from '../gd-ring-maths';

export type GdWeekRingProps = {
  done: number;
  total: number;
  size: GdRingSize;
  /** The viewport's height in px: the hero ring is `min(max, 26dvh)`. Ignored by the fixed sizes. */
  viewportHeight?: number;
  /** Count up to play the bump and bloom (a check-in was just done). */
  bump?: number;
  /** False shows the figure with no roll (the screen is not ready). */
  ready?: boolean;
  /** Loading: only the disc and its track; the arc and the figure are hidden (Today 4.1). */
  empty?: boolean;
  look: GlassLook;
};

export const isHeroSize = (size: GdRingSize): boolean =>
  size === 'heroPhone' || size === 'heroDesktop';
