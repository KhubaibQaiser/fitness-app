import type { GdListLayout } from '@gymos/ui';

export type GdScrubberProps = {
  layout: GdListLayout;
  /** The list column's height and the bottom safe area: the strip is the column less its insets (9.19). */
  columnHeight: number;
  safeBottom: number;
  /** Only a list longer than 2.5 viewports, showing clients, has one (`gdScrubEnabled`). */
  enabled: boolean;
  /** The list's scroll state, as its scroll view reports it. */
  scrollTop: number;
  scrollHeight: number;
  clientHeight: number;
  /** The bubble's word for a scroll offset (`gdScrubWord` of the row there). */
  wordAt: (scrollTop: number) => string;
  /** Scrolls the list to this offset, without animation. */
  onScrollTo: (top: number) => void;
};
