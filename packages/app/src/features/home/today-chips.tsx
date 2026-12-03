'use client';

import { FilterChip, ScrollView, XStack } from '@gymos/ui';
import { FILTERS, type FilterKey } from './today-queue';

/**
 * The filter chips (O142): none active at first, an empty one stays tappable, a second tap clears.
 * `edge`: the pinned phone row runs to the screen's edge, past the column's 16 px (the mock's `.chips.scroll`).
 */
export const TodayChips = ({
  counts,
  filter,
  onChip,
  edge = false,
}: {
  counts: Record<FilterKey, number>;
  filter: FilterKey | null;
  onChip: (key: FilterKey) => void;
  edge?: boolean;
}) => (
  <ScrollView
    horizontal
    showsHorizontalScrollIndicator={false}
    flexGrow={0}
    {...(edge ? { marginHorizontal: -16 } : {})}
  >
    <XStack
      gap="2"
      role="group"
      aria-label="Filter the queue"
      {...(edge ? { paddingHorizontal: 16 } : {})}
    >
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
