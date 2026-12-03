'use client';

import { isWeb } from '@gymos/platform';
import { GhostButton, ListRowMotion, RowGroup, Text, YStack } from '@gymos/ui';
import { TodayEmptyFilter } from './today-empty-filter';
import { TodayGroupHeading } from './today-group-heading';
import {
  actionHref,
  EMPTY_FILTER,
  GROUP_GAP,
  GROUP_ORDER,
  GROUP_TITLE,
  groupCount,
  groupLabel,
  groupLeaving,
} from './today-queue';
import { TodayRow } from './today-row';
import type { TodayScreenModel } from './use-today-screen';

/**
 * The queue by urgency group: each group's heading, then its rows in one card (F5e's RowGroup, which is
 * the list). On web the queue is one roving list for J/K/C (spec layout 6); the keys act only while
 * focus is on one of its rows. A polite status speaks the lead hand-off.
 * Motion (motion.md §5.1): every row sits in a `ListRowMotion` directly inside its RowGroup, and so does
 * every heading, as a sibling of the cards, so what follows a closing group moves with it.
 */
export const TodayQueueList = ({ model }: { model: TodayScreenModel }) => {
  const { rows, entries, filter, scope, open } = model;
  if (filter !== null && rows.length === 0) {
    const empty = EMPTY_FILTER[filter];
    return (
      <TodayEmptyFilter
        title={empty.title}
        {...(empty.hint === undefined ? {} : { hint: empty.hint })}
        onShowAll={model.clearFilter}
      />
    );
  }
  const groups = GROUP_ORDER.filter((group) => rows.some((r) => r.entry.group === group));
  return (
    <YStack {...(isWeb ? { onKeyDown: model.onQueueKey, onFocus: model.onQueueFocus } : {})}>
      <Text role="status" aria-live="polite" position="absolute" opacity={0} pointerEvents="none">
        {model.status}
      </Text>
      {groups.flatMap((group, at) => {
        const groupRows = rows.filter((r) => r.entry.group === group);
        const count = groupCount(groupRows);
        return [
          // The gap between groups, outside the heading's own element: inside it, a heading that became
          // the first changed height, and its old and new snapshots drew 24 px apart during the move.
          ...(at === 0 ? [] : [<YStack key={`${group}:gap`} height={GROUP_GAP} />]),
          <ListRowMotion key={`${group}:heading`} leaving={groupLeaving(groupRows)}>
            <TodayGroupHeading
              title={GROUP_TITLE[group]}
              count={count}
              // The mock's chip frames: a heading with Show all carries no note.
              {...(filter === null
                ? group === 'overdue'
                  ? { note: 'Oldest first' }
                  : {}
                : {
                    action: (
                      // The mock's `.ghead .btn.ghost`: no side padding, and it doesn't grow the heading.
                      <GhostButton
                        alignSelf="center"
                        marginVertical={-11}
                        paddingHorizontal={0}
                        onPress={model.clearFilter}
                      >
                        Show all
                      </GhostButton>
                    ),
                  })}
            />
          </ListRowMotion>,
          <RowGroup key={group} label={groupLabel(group, count)}>
            {groupRows.map((row) => (
              <ListRowMotion
                key={row.entry.key}
                leaving={row.leaving}
                onExited={() => model.onRowExited(row.entry.key)}
              >
                <TodayRow
                  row={row}
                  index={rows.indexOf(row)}
                  scope={scope}
                  actionHref={actionHref(row.entry, entries)}
                  open={open}
                />
              </ListRowMotion>
            ))}
          </RowGroup>,
        ];
      })}
    </YStack>
  );
};
