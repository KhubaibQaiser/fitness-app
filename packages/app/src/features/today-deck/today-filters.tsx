'use client';

import { View } from 'react-native';
import type { GdBreakpoint } from '@gymos/ui';
import { GdSegmented } from '../../glass-deck/gd-segmented';
import { countText, FILTER_LABEL } from './today-deck-copy';
import { DECK_FILTERS, type DeckCounts, type DeckFilter } from './today-deck-queue';

export type TodayFiltersProps = {
  value: DeckFilter;
  counts: DeckCounts;
  bp: GdBreakpoint;
  /** While loading every count is hidden (4.1). */
  loading: boolean;
  onChange: (f: DeckFilter) => void;
};

/**
 * The four filters (design.md 3.3): All, Overdue, Drafts, Flags, each with its count. On desktop the four
 * share the width, so each button is padded `0 6px` (`0 2px` with a 4 px gap at 1024 to 1279, 2.3).
 */
export const TodayFilters = ({ value, counts, bp, loading, onChange }: TodayFiltersProps) => (
  <View style={bp === 'phone' ? { marginTop: 4, marginHorizontal: 16 } : { marginTop: 16 }}>
    <GdSegmented
      label="Narrow the queue"
      items={DECK_FILTERS.map((f) => ({
        id: f,
        label: FILTER_LABEL[f],
        count: countText(counts[f]),
      }))}
      value={value}
      onChange={(id) => onChange(id as DeckFilter)}
      variant={bp === 'phone' ? 'phoneQuiet' : 'full'}
      {...(bp === 'desktop'
        ? { buttonPadX: 6 }
        : bp === 'compact'
          ? { buttonPadX: 2, gap: 4 }
          : {})}
      countsHidden={loading}
      equal
    />
  </View>
);
