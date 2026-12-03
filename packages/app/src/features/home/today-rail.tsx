'use client';

import type { TodayActivity as Activity, ClientScope, TodayWeek as Week } from '@gymos/contracts';
import { YStack } from '@gymos/ui';
import { TodayActivity } from './today-activity';
import { TodayShortcuts } from './today-shortcuts';
import { TodayWeek } from './today-week';

/**
 * Desktop rail (360 of the mock's 744 + 360 columns): the week's check‑ins, recent activity and the
 * keyboard hint, 16 px apart. The week is null when the role may read no check‑in in the scope.
 */
export const TodayRail = ({
  week,
  activity,
  scope,
  showHint,
  open,
}: {
  week: Week | null;
  activity: readonly Activity[];
  scope: ClientScope;
  showHint: boolean;
  open: (href: string) => void;
}) => (
  <YStack gap="4">
    {week ? <TodayWeek week={week} /> : null}
    {activity.length > 0 ? <TodayActivity activity={activity} scope={scope} open={open} /> : null}
    {showHint ? <TodayShortcuts /> : null}
  </YStack>
);
