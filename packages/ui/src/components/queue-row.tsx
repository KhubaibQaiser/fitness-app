'use client';

import { useState, type ReactNode } from 'react';
import type { LayoutChangeEvent } from 'react-native';
import { XStack, YStack } from 'tamagui';
import { Avatar } from './avatar';
import { LINK_KEYS, pressKeys } from './key-press';
import { ROW_GROUP_CLASS, RowCaption, RowFrame, rowPress, RowTitle } from './row-styles';

/** O66: the layout comes from the list's own width, so a tablet split view's list gets the phone row. */
export const QUEUE_ROW_WIDE_PX = 560;
const SIDE_COLUMN = 152;

/**
 * A queue row: avatar, the client's name (the row's link), the overdue chip, a one-line reason with an
 * ellipsis (the full text is on the hub) and a trailing action that is its own link. 64 px from 560 px of
 * list width, 72 px below, where the chip and reason share the second line.
 */
export const QueueRow = ({
  clientId,
  name,
  reason,
  chip,
  action,
  onPress,
}: {
  clientId: string;
  name: string;
  reason: string;
  chip?: ReactNode;
  action?: ReactNode;
  onPress: () => void;
}) => {
  const [wide, setWide] = useState(false);
  const onLayout = (e: LayoutChangeEvent) =>
    setWide(e.nativeEvent.layout.width >= QUEUE_ROW_WIDE_PX);
  const title = (
    <RowTitle
      role="link"
      tabIndex={0}
      onPress={onPress}
      {...pressKeys(onPress, LINK_KEYS)}
      fontWeight="600"
      {...{ cursor: 'pointer' }}
    >
      {name}
    </RowTitle>
  );
  return (
    <RowFrame
      pressable
      className={ROW_GROUP_CLASS}
      onPress={rowPress(onPress)}
      onLayout={onLayout}
      minHeight={wide ? 64 : 72}
      paddingHorizontal={wide ? 16 : 12}
      paddingVertical={wide ? 8 : 6}
    >
      <Avatar id={clientId} name={name} />
      {wide ? (
        <>
          <YStack flex={1} minWidth={0}>
            {title}
            <RowCaption>{reason}</RowCaption>
          </YStack>
          <XStack width={SIDE_COLUMN}>{chip}</XStack>
          <XStack width={SIDE_COLUMN} justifyContent="flex-end">
            {action}
          </XStack>
        </>
      ) : (
        <YStack flex={1} minWidth={0} gap={4}>
          <XStack alignItems="center" gap={8}>
            <YStack flex={1} minWidth={0}>
              {title}
            </YStack>
            {action ? <XStack>{action}</XStack> : null}
          </XStack>
          <XStack alignItems="center" gap={8} minWidth={0}>
            {chip ? <XStack flexShrink={0}>{chip}</XStack> : null}
            <RowCaption flex={1}>{reason}</RowCaption>
          </XStack>
        </YStack>
      )}
    </RowFrame>
  );
};
