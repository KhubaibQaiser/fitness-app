'use client';

import { Skeleton, XStack } from '@gymos/ui';

// A heuristic for lengths the skeleton can't know: the five chips' widths, measured with the mock's counts, at the phone's type and at the type from 744 px.
const CHIPS = [
  '108px tablet:102.5px desktop:102.5px',
  '118.9px tablet:112.5px desktop:112.5px',
  '91.3px tablet:86.9px desktop:86.9px',
  '144.1px tablet:136px desktop:136px',
  '113.4px tablet:107.4px desktop:107.4px',
];

/**
 * Loading: a chip-shaped bone per chip, 44 px and fully round, where the chip row will be, with the loaded
 * row's 8 px gaps and its wrap rule, so the bones take a second row wherever the chips do and nothing below
 * moves when the data lands. `edge`: the pinned phone row doesn't wrap; its bones run past the column's
 * 16 px to the screen's edge, as the chips do (the mock's `.stuck .chips.scroll`).
 */
export const TodayChipsSkeleton = ({ edge = false }: { edge?: boolean }) => (
  <XStack
    gap={8}
    aria-hidden
    testID="today-chips-skeleton"
    {...(edge
      ? { overflow: 'hidden' as const, marginHorizontal: -16, paddingHorizontal: 16 }
      : { flexWrap: 'wrap' as const })}
  >
    {CHIPS.map((width) => (
      <XStack key={width} width={width} flexShrink={0} testID="today-chips-skeleton-bone">
        <Skeleton width="100%" height={44} borderRadius={999} />
      </XStack>
    ))}
  </XStack>
);
