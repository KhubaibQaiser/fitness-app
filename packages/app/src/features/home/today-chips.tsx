'use client';

import { FilterChip, ScrollView, XStack } from '@gymos/ui';
import { FILTERS, type FilterKey } from './today-queue';

/** The filter chips (O142): none active at first, an empty one stays tappable, a second tap clears. */
export const TodayChips = ({
  counts,
  filter,
  onChip,
}: {
  counts: Record<FilterKey, number>;
  filter: FilterKey | null;
  onChip: (key: FilterKey) => void;
}) => (
  <ScrollView horizontal showsHorizontalScrollIndicator={false} flexGrow={0}>
    <XStack gap="2" role="group" aria-label="Filter the queue">
      {FILTERS.map((f) => (
        <FilterChip
          key={f.key}
          label={f.label}
          count={counts[f.key]}
          pressed={filter === f.key}
          onPress={() => onChip(f.key)}
        />
      ))}
    </XStack>
  </ScrollView>
);
