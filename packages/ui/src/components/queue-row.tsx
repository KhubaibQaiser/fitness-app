'use client';

import { useId, type ReactNode } from 'react';
import { isWeb, Text, XStack, YStack } from 'tamagui';
import { ChevronRight } from '../icons';
import { Avatar } from './avatar';
import { Icon } from './icon';
import { LINK_KEYS, pressKeys } from './key-press';
import { ROW_GROUP_CLASS, RowCaption, RowFrame, rowPress, RowTitle } from './row-styles';
import { StatusChip, type StatusChipIcon, type StatusChipTone } from './status-chip';
import { TYPE_ROLE_STYLES } from './typography';
import { useQueueRowLayout } from './use-queue-row-layout';

const ACTION_COLUMN = 152;
/** The approved Today page fits the widest chip, "Check‑in 109 d overdue", in 11.5rem (F5c). */
const CHIP_COLUMN = 184;
/** A narrow lead row's action starts under the name: the 40 px avatar plus the row's 12 px gap. */
const UNDER_AVATAR = 52;

export type QueueRowStatus = { tone: StatusChipTone; label: string; icon?: StatusChipIcon };
/** Narrow rows (O142): a lead row adds its full reason and its action; a safety row (a red flag or a blocked plan) its reason. */
export type QueueRowEmphasis = 'quiet' | 'lead' | 'safety';

/**
 * A queue row. From 560 px of list width (O66): avatar, the client's name (the row's link), a one-line reason with
 * an ellipsis, the status chip in its own column and a trailing action that is its own link, 64 px.
 * Below 560 px, row C (O141, O142): the name wrapping to two lines with a chevron, an optional "Coach: name" line,
 * then the chip, 72 px; `emphasis` adds the full reason and, on the lead row, one full-width action.
 * On native the row is one element named by every text it shows, in reading order; the action stays separate. On web the name is the link, and it points at the chip with `aria-describedby`.
 */
export const QueueRow = ({
  clientId,
  name,
  reason,
  status,
  coach,
  emphasis = 'quiet',
  action,
  onPress,
}: {
  clientId: string;
  name: string;
  reason: string;
  status?: QueueRowStatus;
  /** "you" for the viewer's own clients; narrow rows only, for "All coaches". */
  coach?: string;
  emphasis?: QueueRowEmphasis;
  action?: ReactNode;
  onPress: () => void;
}) => {
  const { wide, onLayout } = useQueueRowLayout();
  const chipId = useId();
  const reasonShown = emphasis !== 'quiet';
  const leadAction = action !== undefined && emphasis === 'lead';
  const coachLine = coach ? `Coach: ${coach}` : undefined;
  // Native names the row by every text it shows, in reading order (WCAG 1.3.1, Phase 2's call on F5c).
  const label = (
    wide
      ? [name, reason, status?.label]
      : [name, coachLine, status?.label, reasonShown ? reason : undefined]
  )
    .filter(Boolean)
    .join(', ');
  const chip = status ? <StatusChip {...status} id={chipId} /> : null;
  const title = (
    <RowTitle
      {...(isWeb && {
        role: 'link' as const,
        tabIndex: 0,
        onPress,
        ...pressKeys(onPress, LINK_KEYS),
        'aria-describedby': status ? chipId : undefined,
        cursor: 'pointer',
      })}
      flex={1}
      fontWeight="600"
      numberOfLines={wide ? 1 : 2}
    >
      {name}
    </RowTitle>
  );
  return (
    <RowFrame
      pressable={isWeb}
      className={ROW_GROUP_CLASS}
      onPress={isWeb ? rowPress(onPress) : undefined}
      onLayout={onLayout}
      flexWrap={wide ? 'nowrap' : 'wrap'}
      alignItems={wide ? 'center' : 'flex-start'}
      minHeight={wide ? 64 : 72}
      paddingHorizontal={wide ? 16 : 12}
      paddingVertical={wide ? 8 : 12}
    >
      {/* Native: one pressable element, so the row reads as one stop and the action stays its own. */}
      <RowFrame
        pressable={!isWeb}
        {...(!isWeb && {
          onPress,
          accessible: true,
          role: 'link' as const,
          'aria-label': label,
        })}
        width="auto"
        flex={1}
        minWidth={0}
        alignSelf="stretch"
        alignItems={wide || (emphasis === 'quiet' && !coach) ? 'center' : 'flex-start'}
      >
        <Avatar id={clientId} name={name} />
        {wide ? (
          <>
            <YStack flex={1} minWidth={0}>
              {title}
              <RowCaption>{reason}</RowCaption>
            </YStack>
            <XStack width={CHIP_COLUMN}>{chip}</XStack>
          </>
        ) : (
          <YStack flex={1} minWidth={0}>
            <XStack alignItems="flex-start" gap={8}>
              {title}
              <XStack marginTop={2}>
                <Icon icon={ChevronRight} size={18} mirrorInRtl />
              </XStack>
            </XStack>
            {coachLine ? <RowCaption>{coachLine}</RowCaption> : null}
            {chip ? <XStack marginTop={coach ? 6 : 2}>{chip}</XStack> : null}
            {reasonShown ? (
              <Text {...TYPE_ROLE_STYLES.body} color="fgSecondary" marginTop={6}>
                {reason}
              </Text>
            ) : null}
          </YStack>
        )}
      </RowFrame>
      {/* The wide row always draws its action column, empty or not, so the chips line up down a list. */}
      {wide ? (
        <XStack width={ACTION_COLUMN} justifyContent="flex-end">
          {action}
        </XStack>
      ) : leadAction ? (
        <YStack width="100%" paddingStart={UNDER_AVATAR}>
          {action}
        </YStack>
      ) : null}
    </RowFrame>
  );
};
