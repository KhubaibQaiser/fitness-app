import type { GdIconName, GdSegmentedVariant } from '@gymos/ui';

export type GdSegmentedItem = {
  id: string;
  label: string;
  /** Shown beside the label in `ink-2` at 500. */
  count?: string;
  icon?: GdIconName;
};

export type GdSegmentedProps = {
  items: readonly GdSegmentedItem[];
  /** The active item's id, or null when none is active (the thumb hides). */
  value: string | null;
  onChange: (id: string) => void;
  variant?: GdSegmentedVariant;
  /** `pressed` (default) marks the active button `aria-pressed`; `current` marks it `aria-current="page"`. */
  semantics?: 'pressed' | 'current';
  /** Equal button widths (`flex: 1 1 0`): the tabs and the phone dock. */
  equal?: boolean;
  /** Names the group for assistive technology. */
  label: string;
};
