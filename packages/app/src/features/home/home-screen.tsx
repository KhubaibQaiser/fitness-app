'use client';

import { isWeb } from '@gymos/platform';
import { Text, TYPE_ROLE_STYLES, XStack, YStack } from '@gymos/ui';
import { AppScreen } from '../shell/app-screen';
import { TodayAllClear } from './today-all-clear';
import { TodayChips } from './today-chips';
import { TodayChipsSkeleton } from './today-chips-skeleton';
import { TodayError } from './today-error';
import { TodayFirstRun } from './today-first-run';
import { TodayOfflineBanner } from './today-offline-banner';
import { TodayQueueList } from './today-queue-list';
import { TodayRail } from './today-rail';
import { TodayRailSkeleton } from './today-rail-skeleton';
import { TodayScopeSwitch } from './today-scope-switch';
import { TodaySkeleton } from './today-skeleton';
import { TodayTopLine } from './today-top-line';
import { TodayTopLineSkeleton } from './today-top-line-skeleton';
import { useTodayScreen } from './use-today-screen';

/**
 * Today (S02): who needs the coach today, and what to do first. A work queue, not a dashboard.
 * Phones and native: the scope switch, the offline banner and the top line scroll above the chip row,
 * which pins under the title (AppScreen's `beforePinned` and `pinnedHeader`). Web from 744 px: all of it
 * is in the page, beside the rail, and the two slots are empty.
 */
export const HomeScreen = () => {
  const model = useTodayScreen();
  const { view } = model;
  const loaded = view.kind === 'queue' || view.kind === 'allClear';
  const chips = (edge: boolean) =>
    view.kind === 'queue' ? (
      <TodayChips counts={model.counts} filter={model.filter} onChip={model.onChip} edge={edge} />
    ) : view.kind === 'loading' ? (
      <TodayChipsSkeleton edge={edge} />
    ) : null;
  const pinned = chips(true);
  const scopeSwitch = model.switchShown ? (
    <TodayScopeSwitch scope={model.scope} onScope={model.onScope} />
  ) : null;
  const banner =
    view.kind === 'queue' && view.offline ? (
      <TodayOfflineBanner asOf={model.asOf} retry={model.retry} />
    ) : null;
  const topLine = (narrow: boolean) =>
    view.kind === 'queue' ? (
      <TodayTopLine parts={model.topLine} />
    ) : (
      <TodayTopLineSkeleton narrow={narrow} />
    );
  // Above the pinned chips. The mock's phone gaps, with the slot's own 4 px above and 12 below the chips:
  // switch to top line 12 + 8, banner to top line 8 + 8, top line to chips 12 + 4.
  const above =
    scopeSwitch === null && pinned === null ? null : (
      <>
        {scopeSwitch === null ? null : (
          <YStack marginBottom={pinned === null ? 0 : 12}>{scopeSwitch}</YStack>
        )}
        {banner === null ? null : <YStack marginBottom={8}>{banner}</YStack>}
        {pinned === null ? null : (
          <YStack marginTop={8} marginBottom={12}>
            {topLine(true)}
          </YStack>
        )}
      </>
    );
  return (
    <AppScreen
      onRefresh={model.onRefresh}
      refreshing={model.refreshing}
      // The mock's page gutters in px (`.pg-phone`, `.pg-desk`): the kit's space tokens give 18 and 46.
      // A prop replaces the Screen's own value, so nothing adds up when the kit's value changes.
      paddingHorizontal="16px tablet:32px desktop:32px"
      {...(above === null
        ? // No slot (all clear, error, first run): the mock's 12 px under the bar on phones, 24 from 744 px.
          { paddingTop: '12px tablet:24px desktop:24px' as const }
        : {
            beforePinned: isWeb ? <YStack className="gymos-below-tablet">{above}</YStack> : above,
            // `beforePinned` brings the screen's 20 px of top padding. Under the chips: the slot's 12 px
            // + 12 = the mock's 24 to the first heading. Web from 744 px, where both slots are empty: none.
            paddingTop: pinned === null ? 0 : isWeb ? ('12px tablet:0px desktop:0px' as const) : 12,
          })}
      {...(pinned === null
        ? {}
        : {
            pinnedHeader: isWeb ? <YStack className="gymos-below-tablet">{pinned}</YStack> : pinned,
          })}
    >
      <XStack gap={24} alignItems="flex-start">
        <YStack flex={744} flexBasis={0} minWidth={0}>
          {isWeb ? (
            // Web from 744 px. Native draws the large title in its header (F6); phone web in the top bar.
            <YStack className="gymos-from-tablet">
              <XStack
                flexWrap="wrap"
                alignItems="center"
                justifyContent="space-between"
                gap={16}
                minHeight={48}
              >
                <Text
                  {...TYPE_ROLE_STYLES.displayTitle}
                  role="heading"
                  aria-level={1}
                  flex={1}
                  minWidth={0}
                >
                  Today
                </Text>
                {scopeSwitch}
              </XStack>
              {banner === null ? null : (
                // The mock's `margin: 12px 0 4px`.
                <YStack marginTop={12} marginBottom={4}>
                  {banner}
                </YStack>
              )}
              {pinned === null ? null : (
                <>
                  {/* The mock's `.topline` margin 8 0 16, and `.today .chips` 24 below. */}
                  <YStack marginTop={8} marginBottom={16}>
                    {topLine(false)}
                  </YStack>
                  <YStack marginBottom={24}>{chips(false)}</YStack>
                </>
              )}
            </YStack>
          ) : null}
          {view.kind === 'queue' ? <TodayQueueList model={model} /> : null}
          {view.kind === 'allClear' ? <TodayAllClear nextDueOn={view.nextDueOn} /> : null}
          {view.kind === 'loading' ? <TodaySkeleton /> : null}
          {view.kind === 'error' ? <TodayError retry={model.retry} /> : null}
          {view.kind === 'firstRun' ? <TodayFirstRun open={model.open} /> : null}
        </YStack>
        {loaded || view.kind === 'loading' ? (
          <YStack
            // From 744 px, the mock's only breakpoint (`md` is 768).
            display="none tablet:flex desktop:flex"
            flex={360}
            flexBasis={0}
            minWidth={0}
            position="sticky"
            // Web: the scroll area runs under the 56 px glass bar, so the mock's 24 px under the bar is 80.
            top={isWeb ? 80 : 0}
          >
            {loaded ? (
              <TodayRail
                week={model.week}
                activity={model.activity}
                scope={model.scope}
                allClear={view.kind === 'allClear'}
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
