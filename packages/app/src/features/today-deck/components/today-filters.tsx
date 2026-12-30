'use client';

import { View } from 'react-native';
import type { GdBreakpoint } from '@gymos/ui';
import { GdSegmented } from '../../../glass-deck/gd-segmented/gd-segmented';
import { countText, FILTER_LABEL } from '../today-deck-copy';
import { DECK_FILTERS, type DeckCounts, type DeckFilter } from '../today-deck-queue';

export type TodayFiltersProps = {
  value: DeckFilter;
  counts: DeckCounts;
  bp: GdBreakpoint;
  /** Desktop: the tabs are under 340 wide and take the compact form (2.5). */
  compact?: boolean;
  /** While loading every count is hidden (4.1). */
  loading: boolean;
  onChange: (f: DeckFilter) => void;
};

/**
 * The four filters (design.md 3.3): All, Overdue, Drafts, Flags, each with its count. On desktop the four
 * share the width, so each button is padded `0 6px` (`0 2px` with a 4 px gap, at 13 px, while the tabs are
 * under 340 wide, 2.5).
 */
export const TodayFilters = ({
  value,
  counts,
  bp,
  compact = false,
  loading,
  onChange,
}: TodayFiltersProps) => (
  <View
    testID="today-block-filters"
    style={bp === 'phone' ? { marginTop: 4, marginHorizontal: 16 } : { marginTop: 16 }}
  >
    <GdSegmented
      label="Narrow the queue"
      items={DECK_FILTERS.map((f) => ({
        id: f,
        label: FILTER_LABEL[f],
        count: countText(counts[f]),
      }))}
      value={value}
      onChange={(id) => {
        const filter = DECK_FILTERS.find((option) => option === id);
        if (filter !== undefined) onChange(filter);
      }}
      variant={bp === 'phone' ? 'phoneQuiet' : 'full'}
      {...(bp === 'phone'
        ? {}
        : compact
          ? { buttonPadX: 2, gap: 4, labelSize: 13 }
          : { buttonPadX: 6, labelSize: 14 })}
      countsHidden={loading}
      equal
    />
  </View>
);
