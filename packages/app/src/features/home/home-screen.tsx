'use client';

import { isWeb } from '@gymos/platform';
import {
  AlertBanner,
  OutlineButton,
  SegmentedControl,
  Text,
  TYPE_ROLE_STYLES,
  XStack,
  YStack,
} from '@gymos/ui';
import { AppScreen } from '../shell/app-screen';
import { TodayAllClear } from './today-all-clear';
import { TodayChips } from './today-chips';
import { TodayError } from './today-error';
import { TodayFirstRun } from './today-first-run';
import { TodayQueueList } from './today-queue-list';
import { TodayRail } from './today-rail';
import { TodaySkeleton } from './today-skeleton';
import { TodayTopLine } from './today-top-line';
import { useTodayScreen } from './use-today-screen';

const SCOPES = [
  { value: 'mine' as const, label: 'Mine' },
  { value: 'all' as const, label: 'All coaches' },
];

/** Today (S02): who needs the coach today, and what to do first. A work queue, not a dashboard. */
export const HomeScreen = () => {
  const model = useTodayScreen();
  const { view } = model;
  const loaded = view.kind === 'queue' || view.kind === 'allClear';
  return (
    <AppScreen>
      <XStack gap="6" alignItems="flex-start">
        <YStack flex={1} minWidth={0} gap="4">
          {/* Native draws the large title in its header (F6). */}
          {isWeb ? (
            <Text {...TYPE_ROLE_STYLES.displayTitle} role="heading" aria-level={1}>
              Today
            </Text>
          ) : null}
          {loaded && model.switchShown ? (
            <SegmentedControl
              options={SCOPES}
              value={model.scope}
              onChange={model.onScope}
              ariaLabel="Whose clients"
            />
          ) : null}
          {view.kind === 'queue' && view.offline ? (
            <AlertBanner
              tone="info"
              title="You're offline"
              action={<OutlineButton onPress={model.retry}>Try again</OutlineButton>}
            >
              {`Showing Today as of ${model.asOf}. It updates when you're back online.`}
            </AlertBanner>
          ) : null}
          {view.kind === 'queue' ? (
            <>
              <TodayTopLine parts={model.topLine} />
              <TodayChips counts={model.counts} filter={model.filter} onChip={model.onChip} />
              <TodayQueueList model={model} />
            </>
          ) : null}
          {view.kind === 'allClear' ? <TodayAllClear nextDueOn={view.nextDueOn} /> : null}
          {view.kind === 'loading' ? <TodaySkeleton /> : null}
          {view.kind === 'error' ? <TodayError retry={model.retry} /> : null}
          {view.kind === 'firstRun' ? <TodayFirstRun open={model.open} /> : null}
        </YStack>
        {loaded ? (
          <YStack display="none md:flex" width="33%" position="sticky" top={0}>
            <TodayRail
              week={model.week}
              activity={model.activity}
              showHint={view.kind === 'queue'}
            />
          </YStack>
        ) : null}
      </XStack>
    </AppScreen>
  );
};
