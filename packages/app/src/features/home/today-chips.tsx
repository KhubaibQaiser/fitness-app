'use client';

import { FilterChip, ScrollView, XStack, YStack } from '@gymos/ui';
import { chipDomId, showChip } from './queue-focus';
import { FILTERS, type FilterKey } from './today-queue';

/**
 * The filter chips (O142): none active at first, an empty one stays tappable, a second tap clears.
 * `edge`: the pinned phone row scrolls sideways and runs to the screen's edge, past the column's 16 px
 * (the mock's `.chips.scroll`), and a pressed chip scrolls into view. Without it, from 744 px, the chips
 * wrap (the mock's `.chips`).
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
}) => {
  const chips = (
    <XStack
      gap={8}
      role="group"
      aria-label="Filter the queue"
      {...(edge ? { paddingHorizontal: 16 } : { flexWrap: 'wrap' as const })}
    >
      {FILTERS.map((f) => {
        const chip = (
          <FilterChip
            key={f.key}
            label={f.label}
            count={counts[f.key]}
            pressed={filter === f.key}
            onPress={() => {
              if (edge) showChip(f.key);
              onChip(f.key);
            }}
          />
        );
        return edge ? (
          <YStack key={f.key} id={chipDomId(f.key)}>
            {chip}
          </YStack>
        ) : (
          chip
        );
      })}
    </XStack>
  );
  return edge ? (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      flexGrow={0}
      marginHorizontal={-16}
    >
      {chips}
    </ScrollView>
  ) : (
    chips
  );
};
