import type { GdIconName, GdSegmentedVariant } from '@gymos/ui';

export type GdSegmentedItem = {
  id: string;
  label: string;
  /** Shown beside the label in `ink-2` at 500. */
  count?: string;
  icon?: GdIconName;
  /** The accessible name when it must say more than the label and count (a count past 999 reads "1.2k"). */
  name?: string;
  /** Its words drawn at four-fifths strength, kept in place (a chip with nothing in it, 9.17). */
  dim?: boolean;
  /** A count in a lens on the item (the dock's Inbox, 9.3). Null: no badge now, but the item can have one. */
  badge?: string | null;
  /** A 12 px `alert` after the label in `over` or `flag`: a problem the item holds while not shown (Plan 17.6). */
  alert?: 'over' | 'flag';
  /** Not reachable yet: dimmed, `aria-disabled`, a press does nothing (the intake's steps not reached, 5.3). */
  disabled?: boolean;
  /** A 14 px check before the label: a finished step (intake 5.3). */
  done?: boolean;
};

export type GdSegmentedProps = {
  items: readonly GdSegmentedItem[];
  /** The active item's id, or null when none is active (the thumb hides). */
  value: string | null;
  onChange: (id: string) => void;
  variant?: GdSegmentedVariant;
  /**
   * `pressed` (default) marks the active button `aria-pressed`; `current` marks it `aria-current="page"`; `step`
   * marks it `aria-current="step"` (the intake's steps, 14.2 item 11).
   */
  semantics?: 'pressed' | 'current' | 'step';
  /** Equal button widths (`flex: 1 1 0`): the tabs and the phone dock. */
  equal?: boolean;
  /** Names the group for assistive technology. */
  label: string;
  /** A screen's own button side padding and inner gap (Today's tabs share the width: `0 6px`, 2.3 `0 2px`). */
  buttonPadX?: number;
  gap?: number;
  /** A screen's own least button width (Plan's option tabs: 44, 17.6). */
  buttonMinWidth?: number;
  buttonMinHeight?: number;
  /** The counts keep their space but are not shown (a screen still loading, Today 4.1). */
  countsHidden?: boolean;
  /** A screen's own label and count size (the chips under 360 px are 12, 9.17); line height follows it. */
  labelSize?: number;
  /** Icons only (the compact sidebar, 9.33): the label is hidden, the name stays, and a tooltip shows it. */
  iconOnly?: boolean;
};
