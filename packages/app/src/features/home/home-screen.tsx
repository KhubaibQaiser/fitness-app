'use client';

import { isWeb } from '@gymos/platform';
import {
  AlertBanner,
  Icon,
  SegmentedControl,
  Text,
  TYPE_ROLE_STYLES,
  WifiOff,
  XStack,
  YStack,
} from '@gymos/ui';
import { AppScreen } from '../shell/app-screen';
import { TodayAllClear } from './today-all-clear';
import { TodayChips } from './today-chips';
import { TodayChipsSkeleton } from './today-chips-skeleton';
import { TodayError } from './today-error';
import { TodayFirstRun } from './today-first-run';
import { TodayQueueList } from './today-queue-list';
import { TodayRail } from './today-rail';
import { TodayRailSkeleton } from './today-rail-skeleton';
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
  // The chip row: pinned under the title on phones and native (AppScreen's slot), in the page from 744 px.
  const chips = (edge: boolean) =>
    view.kind === 'queue' ? (
      <TodayChips counts={model.counts} filter={model.filter} onChip={model.onChip} edge={edge} />
    ) : view.kind === 'loading' ? (
      <TodayChipsSkeleton />
    ) : null;
  const pinned = chips(true);
  return (
    <AppScreen
      onRefresh={model.onRefresh}
      refreshing={model.refreshing}
      {...(pinned === null
        ? {}
        : {
            pinnedHeader: isWeb ? <YStack className="gymos-below-tablet">{pinned}</YStack> : pinned,
          })}
    >
      <XStack
        gap="6"
        alignItems="flex-start"
        // ponytail: AppScreen keeps the pinned slot's 16 px of padding from 744 px, where the slot is
        // empty; this takes it back. Drop it when the slot can be phone-only (a shell finding).
        {...(isWeb && pinned !== null ? { marginTop: '0px tablet:-16px desktop:-16px' } : {})}
      >
        <YStack flex={744} flexBasis={0} minWidth={0}>
          {isWeb || model.switchShown ? (
            <XStack
              flexWrap="wrap"
              alignItems="center"
              justifyContent="space-between"
              gap="4"
              minHeight="0px tablet:48px desktop:48px"
            >
              {/* Native draws the large title in its header (F6); phone web in the shell's top bar. */}
              {isWeb ? (
                <YStack className="gymos-from-tablet" flex={1} minWidth={0}>
                  <Text {...TYPE_ROLE_STYLES.displayTitle} role="heading" aria-level={1}>
                    Today
                  </Text>
                </YStack>
              ) : null}
              {model.switchShown ? (
                // Phones: two equal segments across the column. From 744 px it trails the title.
                <YStack width="100% tablet:auto desktop:auto">
                  <SegmentedControl
                    options={SCOPES}
                    value={model.scope}
                    onChange={model.onScope}
                    ariaLabel="Clients shown"
                  />
                </YStack>
              ) : null}
            </XStack>
          ) : null}
          {view.kind === 'queue' && view.offline ? (
            <YStack marginTop="2">
              <AlertBanner
                tone="info"
                title="You're offline"
                icon={<Icon icon={WifiOff} size={18} color="statusInfoWashText" />}
                action={{ label: 'Try again', onPress: model.retry }}
              >
                {`Showing Today as of ${model.asOf}. It updates when you're back online.`}
              </AlertBanner>
            </YStack>
          ) : null}
          {view.kind === 'queue' ? (
            <>
              <YStack marginTop="2" marginBottom="4">
                <TodayTopLine parts={model.topLine} />
              </YStack>
              {isWeb ? (
                <YStack className="gymos-from-tablet" marginBottom="6">
                  {chips(false)}
                </YStack>
              ) : null}
              <TodayQueueList model={model} />
            </>
          ) : null}
          {view.kind === 'allClear' ? <TodayAllClear nextDueOn={view.nextDueOn} /> : null}
          {view.kind === 'loading' ? <TodaySkeleton /> : null}
          {view.kind === 'error' ? <TodayError retry={model.retry} /> : null}
          {view.kind === 'firstRun' ? <TodayFirstRun open={model.open} /> : null}
        </YStack>
        {loaded || view.kind === 'loading' ? (
          <YStack
            display="none md:flex"
            flex={360}
            flexBasis={0}
            minWidth={0}
            position="sticky"
            top={0}
          >
            {loaded ? (
              <TodayRail
                week={model.week}
                activity={model.activity}
                showHint={view.kind === 'queue'}
                open={model.open}
              />
            ) : (
              <TodayRailSkeleton />
            )}
          </YStack>
        ) : null}
      </XStack>
    </AppScreen>
  );
};
