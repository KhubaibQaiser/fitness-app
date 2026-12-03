'use client';

import { Skeleton, XStack } from '@gymos/ui';

// The five chips' widths, mixed as their labels are.
const CHIPS = [108, 112, 92, 132, 104];

/** Loading: five chip-shaped bones, 44 px and fully round, where the chip row will be. */
export const TodayChipsSkeleton = () => (
  <XStack gap="2" overflow="hidden" aria-hidden>
    {CHIPS.map((width) => (
      <Skeleton key={width} width={width} height={44} borderRadius={999} />
    ))}
  </XStack>
);
