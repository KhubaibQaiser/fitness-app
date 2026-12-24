import type { ThumbPlace } from '@gymos/ui';

export type GdThumbProps = {
  place: ThumbPlace;
  radius: number;
  /** Set the place without a transition: first layout and resize (9.1). */
  jump: boolean;
  fill?: string;
};
