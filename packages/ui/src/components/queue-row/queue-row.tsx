'use client';

import { useId, type ReactNode, type Ref } from 'react';
import { isWeb, Text, XStack, YStack, type TamaguiElement } from 'tamagui';
import { ChevronRight } from '../../icons';
import { FadeIn } from '../../motion/fade-in';
import { Avatar } from '../avatar/avatar';
import { Icon } from '../icon';
import { LINK_KEYS, pressKeys } from '../key-press';
import { RowCaption } from '../row-caption';
import { RowFrame } from '../row-frame';
import { ROW_GROUP_CLASS, rowPress } from '../row-styles';
import { StatusChip } from '../status-chip/status-chip';
import type { StatusChipIcon, StatusChipTone } from '../status-chip/status-chip-tokens';
import { TYPE_ROLE_STYLES } from '../typography';
import { QueueRowTitle } from './components/queue-row-title';
import { useQueueRowFade } from './use-queue-row-fade';
import { useQueueRowLayout } from './use-queue-row-layout';

const ACTION_COLUMN = 152;
/** The approved Today page fits the widest chip, "Check‑in 109 d overdue", in 11.5rem (F5c). */
const CHIP_COLUMN = 184;
/** A narrow lead row's action starts under the name: the 40 px avatar plus the row's 12 px gap. */
const UNDER_AVATAR = 52;

export type QueueRowStatus = { tone: StatusChipTone; label: string; icon?: StatusChipIcon };
/** Narrow rows (O142): a lead row adds its full reason and its action; a safety row (a red flag or a blocked plan) its reason. */
export type QueueRowEmphasis = 'quiet' | 'lead' | 'safety';
/** The button density the row's action takes: `sm` (36 px) in a wide row, `md` on a narrow lead row (Today's mock). */
export type QueueRowActionDensity = 'sm' | 'md';

/**
 * A queue row. From 560 px of list width (O66): avatar, the client's name (the row's link), a one-line reason with
 * an ellipsis, led by the coach on "All coaches" ("Demo coach 3 · reason", "You · reason"), the status chip in its
 * own column and a trailing action that is its own link, 64 px.
 * Below 560 px, row C (O141, O142): the name wrapping to two lines with a chevron, an optional "Coach: name" line,
 * then the chip, 72 px; `emphasis` adds the full reason and, on the lead row, one full-width action, both fading in
 * when the row becomes the lead.
 * On native the row is one element named by every text it shows, in reading order; the action stays separate. On web the name is the link, and it points at the chip with `aria-describedby`.
 * `ref` reaches the row's focus target (the name link on web, the row on native), so a screen can move focus to a new lead row.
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
  tabIndex = 0,
  ref,
}: {
  clientId: string;
  name: string;
  reason: string;
  status?: QueueRowStatus;
  /** The client's coach on "All coaches", "you" for the viewer's own clients. */
  coach?: string;
  emphasis?: QueueRowEmphasis;
  /** A node, or a function given the density to draw it at, since only the row knows whether it's wide. */
  action?: ReactNode | ((density: QueueRowActionDensity) => ReactNode);
  onPress: () => void;
  /** Web: the name link's tab stop, for a roving list (one Tab stop, arrows between rows). */
  tabIndex?: number;
  ref?: Ref<TamaguiElement>;
}) => {
  const { wide, onLayout, ringed, ringHandlers } = useQueueRowLayout();
  const chipId = useId();
  const reasonShown = emphasis !== 'quiet';
  const leadAction = action !== undefined && emphasis === 'lead';
  const actionNode = typeof action === 'function' ? action(wide ? 'sm' : 'md') : action;
  // Only what a row that becomes the lead newly shows fades in; first paint and a fresh list draw at once.
  // A screen that keys its list by scope mounts fresh rows on a switch.
  const fade = useQueueRowFade(reasonShown, emphasis === 'lead');
  const enter = (fades: boolean, node: ReactNode) => (fades ? <FadeIn>{node}</FadeIn> : node);
  const coachLine = coach ? `Coach: ${coach}` : undefined;
  const caption = coach ? `${coach === 'you' ? 'You' : coach} · ${reason}` : reason;
  // Native names the row by every text it shows, in reading order (WCAG 1.3.1, Phase 2's call on F5c).
  const label = (
    wide
      ? [name, caption, status?.label]
      : [name, coachLine, status?.label, reasonShown ? reason : undefined]
  )
    .filter(Boolean)
    .join(', ');
  const chip = status ? <StatusChip {...status} id={chipId} /> : null;
  const title = (
    <QueueRowTitle
      {...(isWeb && {
        ...(ref && { ref }),
        role: 'link' as const,
        tabIndex,
        onPress,
        ...pressKeys(onPress, LINK_KEYS),
        'aria-describedby': status ? chipId : undefined,
        cursor: 'pointer',
        // The name link is the focus target, and the ring goes round the whole row (Today's `.qrow.is-focus`).
        // The name drops its own ring only once the row has taken it, so a missed event never leaves none.
        ...ringHandlers,
        ...(ringed && { outlineWidth: 0 }),
      })}
      flex={1}
      numberOfLines={wide ? 1 : 2}
    >
      {name}
    </QueueRowTitle>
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
      {...(ringed && {
        outlineWidth: 2,
        outlineStyle: 'solid',
        outlineColor: 'focusRing',
        outlineOffset: -2,
      })}
    >
      {/* Native: one pressable element, so the row reads as one stop and the action stays its own. */}
      <RowFrame
        pressable={!isWeb}
        {...(!isWeb && {
          ...(ref && { ref }),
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
            {/* Today's wide `.qrow` is a two-row grid that stretches into the row's 48 px content box, which
                puts the 22 px name and the 20 px reason 24 px apart, centre to centre. Stacked, they are 21. */}
            <YStack flex={1} minWidth={0} gap={3}>
              {title}
              <Text {...TYPE_ROLE_STYLES.body} color="fgSecondary" numberOfLines={1}>
                {caption}
              </Text>
            </YStack>
            <XStack width={CHIP_COLUMN}>{chip}</XStack>
          </>
        ) : (
          <YStack flex={1} minWidth={0}>
            <XStack alignItems="flex-start" gap={12}>
              {title}
              <XStack marginTop={2}>
                <Icon icon={ChevronRight} size={18} mirrorInRtl />
              </XStack>
            </XStack>
            {coachLine ? <RowCaption>{coachLine}</RowCaption> : null}
            {chip ? <XStack marginTop={coach ? 6 : 2}>{chip}</XStack> : null}
            {reasonShown
              ? enter(
                  fade.reason,
                  <Text {...TYPE_ROLE_STYLES.body} color="fgSecondary" marginTop={6}>
                    {reason}
                  </Text>,
                )
              : null}
          </YStack>
        )}
      </RowFrame>
      {/* The wide row always draws its action column, empty or not, so the chips line up down a list. */}
      {wide ? (
        <XStack width={ACTION_COLUMN} justifyContent="flex-end">
          {actionNode}
        </XStack>
      ) : leadAction ? (
        <YStack width="100%" paddingStart={UNDER_AVATAR}>
          {enter(fade.action, actionNode)}
        </YStack>
      ) : null}
    </RowFrame>
  );
};
