'use client';

import { Skeleton, XStack } from '@gymos/ui';

// The five chips' widths, mixed as their labels are.
const CHIPS = [108, 112, 92, 132, 104];

/**
 * Loading: five chip-shaped bones, 44 px and fully round, where the chip row will be. `edge`: the pinned
 * phone row's bones run past the column's 16 px to the screen's edge, as the chips do (the mock's
 * `.stuck .chips.scroll`).
 */
export const TodayChipsSkeleton = ({ edge = false }: { edge?: boolean }) => (
  <XStack
    gap={8}
    overflow="hidden"
    aria-hidden
    {...(edge ? { marginHorizontal: -16, paddingHorizontal: 16 } : {})}
  >
    {CHIPS.map((width) => (
      <Skeleton key={width} width={width} height={44} borderRadius={999} />
    ))}
  </XStack>
);
