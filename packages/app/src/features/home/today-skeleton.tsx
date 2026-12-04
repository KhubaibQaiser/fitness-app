'use client';

import { Card, Skeleton, SkeletonRegion, XStack, YStack } from '@gymos/ui';
import { GROUP_GAP } from './today-queue';
import { TodaySkeletonRow } from './today-skeleton-row';
import {
  SKELETON_CSS,
  SKELETON_LIST_CLASS,
  SKELETON_NARROW_CLASS,
  SKELETON_STYLE_HREF,
  SKELETON_WIDE_CLASS,
} from './today-skeleton-styles';
import { useSkeletonShape } from './use-skeleton-shape';

// The mock's loading frames: the lead's row alone, then a group of five in a wide list, of four in a narrow one.
const GROUPS = [
  { heading: 96, wide: 1, narrow: 1 },
  { heading: 120, wide: 5, narrow: 4 },
];

/**
 * Loading, the queue's part, laid out as the loaded queue so nothing shifts (the mock's `.skel`): a
 * heading bar per group and rows in cards with hairlines. The top line's and the chips' bones are the
 * screen's, in the same slots as the loaded ones. The row shape follows the list's own width, as a loaded
 * row's does (`useSkeletonShape`): measured on native; on web (`byContainer`) both shapes are drawn and a
 * container query on the rows' box shows one, from the server's HTML on.
 */
export const TodaySkeleton = () => {
  const { wide, narrow, twoReasonLines, byContainer, onLayout } = useSkeletonShape();
  const classed = (className: string) => (byContainer ? { className } : {});
  const lead = { lead: true, twoReasonLines, byContainer };
  return (
    <SkeletonRegion label="Loading Today">
      {byContainer ? (
        <style href={SKELETON_STYLE_HREF} precedence="default">
          {SKELETON_CSS}
        </style>
      ) : null}
      {GROUPS.map((g, group) => (
        <YStack key={g.heading} marginTop={group === 0 ? 0 : GROUP_GAP}>
          <XStack minHeight={22} marginBottom={8} alignItems="center">
            <Skeleton width={g.heading} height={14} borderRadius={6} />
          </XStack>
          <Card padding={0} gap={0}>
            <YStack {...classed(SKELETON_LIST_CLASS)}>
              {Array.from({ length: wide ? g.wide : g.narrow }, (_, row) => (
                <YStack
                  key={row}
                  {...(group === 0 && row === 0 ? { testID: 'today-skeleton-measure' } : {})}
                  {...(onLayout && group === 0 && row === 0 ? { onLayout } : {})}
                  // A row only the wide list has: no bone and no hairline in a narrow list.
                  {...(row >= g.narrow ? classed(SKELETON_WIDE_CLASS) : {})}
                  {...(row > 0 ? { borderTopWidth: 1, borderTopColor: 'borderSubtle' } : {})}
                >
                  {wide ? (
                    <YStack testID="today-skeleton-wide" {...classed(SKELETON_WIDE_CLASS)}>
                      <TodaySkeletonRow wide hairline={row > 0} />
                    </YStack>
                  ) : null}
                  {narrow && row < g.narrow ? (
                    <YStack testID="today-skeleton-narrow" {...classed(SKELETON_NARROW_CLASS)}>
                      <TodaySkeletonRow
                        wide={false}
                        hairline={row > 0}
                        {...(group === 0 && row === 0 ? lead : {})}
                      />
                    </YStack>
                  ) : null}
                </YStack>
              ))}
            </YStack>
          </Card>
        </YStack>
      ))}
    </SkeletonRegion>
  );
};
