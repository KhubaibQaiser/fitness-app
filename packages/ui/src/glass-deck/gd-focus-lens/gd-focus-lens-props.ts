import type { GdListLayout } from '../gd-list-logic';

export type GdFocusLensProps = {
  /** The row in focus, or null with the lens off. */
  index: number | null;
  layout: GdListLayout;
  /** Rows farther than this from the last place cut instead of travelling. */
  viewportHeight: number;
};
