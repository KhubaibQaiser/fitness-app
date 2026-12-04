'use client';

import { OutlineButton, PrimaryButton, QueueRow, StaggerItem, YStack } from '@gymos/ui';
import { rowDomId, rowRef } from './queue-focus';
import { coachName, rowEmphasis, type QueueRowModel } from './today-queue';

/**
 * One queue row (F5c's QueueRow): the lead row's action is the one filled button (O140), the rest are
 * secondary, 36 px in a wide row (the row says which). The first view staggers in, 30 ms a row. The row's
 * leaving and moving belong to the `ListRowMotion` around it, in the list. Only the roving list's
 * current row is a Tab stop, with its action (spec layout 6).
 */
export const TodayRow = ({
  row,
  index,
  scope,
  actionHref,
  open,
}: {
  row: QueueRowModel;
  /** Place among the rows drawn, for the first view's stagger. */
  index: number;
  scope: 'mine' | 'all';
  actionHref: string;
  open: (href: string) => void;
}) => {
  const { entry, lead, tabStop } = row;
  const Button = lead ? PrimaryButton : OutlineButton;
  const coach = coachName(entry, scope);
  const tabIndex = tabStop ? 0 : -1;
  return (
    <StaggerItem index={index}>
      <YStack id={rowDomId(entry.key)}>
        <QueueRow
          ref={rowRef(entry.key)}
          clientId={entry.id}
          name={entry.name}
          reason={entry.reason}
          status={entry.status}
          {...(coach === undefined ? {} : { coach })}
          emphasis={rowEmphasis(entry, lead)}
          tabIndex={tabIndex}
          onPress={() => open(entry.href)}
          action={(density) => (
            <Button
              density={density}
              tabIndex={tabIndex}
              aria-label={`${entry.action.label}, ${entry.name}`}
              onPress={() => open(actionHref)}
            >
              {entry.action.label}
            </Button>
          )}
        />
      </YStack>
    </StaggerItem>
  );
};
