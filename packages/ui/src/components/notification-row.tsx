'use client';

import type { ReactNode } from 'react';
import { XStack, YStack } from 'tamagui';
import { LINK_KEYS, pressKeys } from './key-press';
import { RowCaption } from './row-caption';
import { RowFrame } from './row-frame';
import { ROW_GROUP_CLASS, rowPress } from './row-styles';
import { RowTitle } from './row-title';

type NotificationRowProps = {
  title: string;
  time: string;
  subtitle?: string;
  unread?: boolean;
  priority?: 'high' | 'normal';
  icon?: ReactNode;
  trailing?: ReactNode;
  onPress?: () => void;
};

/**
 * A notification row: the unread dot in `brand.text`, a 600-weight sentence when unread, and "Unread." first
 * for screen readers (O66; closes the unread-dot part of #211). With `onPress` it is a link.
 */
export const NotificationRow = ({
  title,
  time,
  subtitle,
  unread = false,
  priority = 'normal',
  icon,
  trailing,
  onPress,
}: NotificationRowProps) => {
  const high = priority === 'high';
  return (
    <RowFrame
      alignItems="flex-start"
      paddingHorizontal={8}
      paddingVertical={12}
      minHeight={44}
      pressable={onPress !== undefined}
      {...(onPress
        ? {
            role: 'link' as const,
            tabIndex: 0,
            onPress: rowPress(onPress),
            ...pressKeys(onPress, LINK_KEYS),
            className: ROW_GROUP_CLASS,
          }
        : {})}
      aria-label={`${unread ? 'Unread. ' : ''}${high ? 'High priority. ' : ''}${title}. ${time}`}
    >
      <YStack
        aria-hidden
        width={8}
        height={8}
        marginTop={16}
        borderRadius={4}
        flexShrink={0}
        backgroundColor={unread ? 'actionText' : 'transparent'}
      />
      <YStack
        aria-hidden
        width={40}
        height={40}
        borderRadius={20}
        alignItems="center"
        justifyContent="center"
        flexShrink={0}
        backgroundColor={high ? 'statusDangerWash' : 'bgHover'}
      >
        {icon}
      </YStack>
      <YStack flex={1} minWidth={0} gap={4}>
        <RowTitle fontWeight={unread ? '600' : '400'} numberOfLines={2}>
          {title}
        </RowTitle>
        {subtitle ? <RowCaption>{subtitle}</RowCaption> : null}
        <RowCaption>{time}</RowCaption>
      </YStack>
      {trailing ? <XStack alignSelf="center">{trailing}</XStack> : null}
    </RowFrame>
  );
};
