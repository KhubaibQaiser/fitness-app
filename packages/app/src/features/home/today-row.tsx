'use client';

import { FadeIn, OutlineButton, PrimaryButton, QueueRow, StaggerItem, YStack } from '@gymos/ui';
import { rowDomId } from './queue-focus';
import { coachName, rowEmphasis, type QueueEntry } from './today-queue';

/**
 * One queue row (F5c's QueueRow): the first row's action is the one filled button (O140), the rest
 * are secondary. A leaving row fades out (`fast`); the first view staggers in, 30 ms a row.
 */
export const TodayRow = ({
  entry,
  index,
  leaving,
  scope,
  actionHref,
  open,
}: {
  entry: QueueEntry;
  /** Place among the rows shown, leaving rows excluded: 0 is the lead. */
  index: number;
  leaving: boolean;
  scope: 'mine' | 'all';
  actionHref: string;
  open: (href: string) => void;
}) => {
  const Button = index === 0 ? PrimaryButton : OutlineButton;
  const emphasis = rowEmphasis(entry, index);
  const coach = coachName(entry, scope);
  return (
    <FadeIn visible={!leaving}>
      <StaggerItem index={index}>
        <YStack id={rowDomId(entry.key)}>
          <QueueRow
            clientId={entry.id}
            name={entry.name}
            reason={entry.reason}
            status={entry.status}
            {...(coach === undefined ? {} : { coach })}
            emphasis={emphasis}
            onPress={() => open(entry.href)}
            action={
              // Keyed by emphasis, so the new lead's button fades in when it takes the lead.
              <FadeIn key={emphasis}>
                <Button
                  aria-label={`${entry.action.label}, ${entry.name}`}
                  onPress={() => open(actionHref)}
                >
                  {entry.action.label}
                </Button>
              </FadeIn>
            }
          />
        </YStack>
      </StaggerItem>
    </FadeIn>
  );
};
