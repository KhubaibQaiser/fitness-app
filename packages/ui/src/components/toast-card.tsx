'use client';

import type { ToastT } from '@tamagui/toast';
import { Text, XStack } from 'tamagui';
import { GhostButton } from './buttons';
import { toastVariant, type ToastVariant } from './toast-layout';

// Info keeps the plain raised card. The other three use the same washes as AlertBanner.
const TONE: Record<ToastVariant, { bg: string; border: string; fg: string }> = {
  info: { bg: 'bgRaised', border: 'borderSubtle', fg: 'fgPrimary' },
  warning: { bg: 'warningMuted', border: 'statusWarningBorder', fg: 'statusWarningWashText' },
  error: { bg: 'statusDangerWash', border: 'statusDangerBorder', fg: 'statusDangerWashText' },
  success: { bg: 'successMuted', border: 'statusSuccessBorder', fg: 'statusSuccessWashText' },
};

const messageOf = (title: ToastT['title']): string => {
  const value = typeof title === 'function' ? title() : title;
  return typeof value === 'string' ? value : '';
};

const actionOf = (item: ToastT): { label: string; onPress: () => void } | undefined => {
  const data = item.data;
  const label = data?.label;
  const onPress = data?.onPress;
  if (typeof label !== 'string' || typeof onPress !== 'function') return undefined;
  const press = onPress as () => void;
  return { label, onPress: press };
};

/** The Glass Deck toast card. One look on web, iOS and Android (ADR-0030). */
export const ToastCard = ({ item, onClose }: { item: ToastT; onClose: () => void }) => {
  const action = actionOf(item);
  const tone = TONE[toastVariant(item.type)];
  return (
    <XStack
      testID="gymos-toast"
      alignSelf="flex-end"
      alignItems="center"
      gap="3"
      minHeight={48}
      maxWidth="100%"
      style={{ width: 'fit-content' }}
      paddingStart="4"
      paddingEnd={action ? '1' : '4'}
      paddingVertical="1"
      borderRadius={12}
      backgroundColor={tone.bg}
      borderWidth={1}
      borderColor={tone.border}
    >
      <Text
        flexShrink={1}
        minWidth={0}
        fontSize={14}
        color={tone.fg}
        numberOfLines={2}
        ellipsizeMode="tail"
      >
        {messageOf(item.title)}
      </Text>
      {action ? (
        <GhostButton
          color="actionWashText"
          fontWeight="600"
          onPress={() => {
            action.onPress();
            onClose();
          }}
        >
          {action.label}
        </GhostButton>
      ) : null}
    </XStack>
  );
};
