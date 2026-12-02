'use client';

import { isWeb } from '@gymos/platform';
import { EmptyState, GhostButton, Text, TYPE_ROLE_STYLES, XStack, YStack } from '@gymos/ui';
import { actionHref, EMPTY_FILTER, GROUP_ORDER, GROUP_TITLE, groupLabel } from './today-queue';
import { TodayRow } from './today-row';
import type { TodayScreenModel } from './use-today-screen';

/**
 * The queue by urgency group. On web it is one roving list for J/K/C (spec layout 6); the keys act only
 * while focus is on one of its rows. A polite status speaks the lead hand-off.
 */
export const TodayQueueList = ({ model }: { model: TodayScreenModel }) => {
  const { rows, visible, entries, filter, scope, open } = model;
  const showAll =
    filter === null ? null : <GhostButton onPress={model.clearFilter}>Show all</GhostButton>;
  if (filter !== null && visible.length === 0 && rows.length === 0) {
    const empty = EMPTY_FILTER[filter];
    return (
      <EmptyState
        title={empty.title}
        {...(empty.hint === undefined ? {} : { hint: empty.hint })}
        action={showAll}
      />
    );
  }
  return (
    <YStack gap="5" {...(isWeb ? { onKeyDown: model.onQueueKey } : {})}>
      <Text role="status" aria-live="polite" position="absolute" opacity={0} pointerEvents="none">
        {model.status}
      </Text>
      {GROUP_ORDER.map((group) => {
        const groupRows = rows.filter((r) => r.entry.group === group);
        if (groupRows.length === 0) return null;
        const count = groupRows.filter((r) => !r.leaving).length;
        return (
          <YStack key={group} gap="2" role="list" aria-label={groupLabel(group, count)}>
            <XStack alignItems="center" justifyContent="space-between" gap="2">
              <Text {...TYPE_ROLE_STYLES.label} color="fgSecondary" role="heading" aria-level={3}>
                {`${GROUP_TITLE[group]} · ${count}`}
              </Text>
              {group === 'overdue' ? (
                <Text {...TYPE_ROLE_STYLES.caption} color="fgSecondary">
                  Oldest first
                </Text>
              ) : null}
              {showAll}
            </XStack>
            {groupRows.map(({ entry, leaving }) => (
              <YStack key={entry.key} role="listitem">
                <TodayRow
                  entry={entry}
                  index={leaving ? -1 : visible.indexOf(entry)}
                  leaving={leaving}
                  scope={scope}
                  actionHref={actionHref(entry, entries)}
                  open={open}
                />
              </YStack>
            ))}
          </YStack>
        );
      })}
    </YStack>
  );
};
