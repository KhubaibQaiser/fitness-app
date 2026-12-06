'use client';

import { View } from 'react-native';
import { GdSegmented } from '../../glass-deck/gd-segmented';
import { countText, FILTER_LABEL } from './today-deck-copy';
import { DECK_FILTERS, type DeckCounts, type DeckFilter } from './today-deck-queue';

export type TodayFiltersProps = {
  value: DeckFilter;
  counts: DeckCounts;
  phone: boolean;
  onChange: (f: DeckFilter) => void;
};

/** The four filters (design.md 3.3): All, Overdue, Drafts, Flags, each with its count. */
export const TodayFilters = ({ value, counts, phone, onChange }: TodayFiltersProps) => (
  <View style={phone ? { marginTop: 4, marginHorizontal: 16 } : { marginTop: 16 }}>
    <GdSegmented
      label="Narrow the queue"
      items={DECK_FILTERS.map((f) => ({
        id: f,
        label: FILTER_LABEL[f],
        count: countText(counts[f]),
      }))}
      value={value}
      onChange={(id) => onChange(id as DeckFilter)}
      variant={phone ? 'phoneQuiet' : 'full'}
      equal
    />
  </View>
);
