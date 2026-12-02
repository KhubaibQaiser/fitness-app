'use client';

import { Bell, Icon, Text, XStack, YStack } from '@gymos/ui';
import { useNativeBell } from './use-native-bell';

/**
 * Today's header bell on iOS and Android (F6 requirements 2 and 4): opens the inbox, names the unread
 * count, and shows it as the neutral inverse pill, never red (O71). It reads the coach layout's route.
 */
export const NativeBell = ({ onOpen }: { onOpen: () => void }) => {
  const { badge, label } = useNativeBell();
  return (
    <XStack
      role="button"
      aria-label={label}
      onPress={onOpen}
      width={44}
      height={44}
      alignItems="center"
      justifyContent="center"
    >
      <Icon icon={Bell} size={22} color="fgPrimary" />
      {badge ? (
        <YStack
          position="absolute"
          top={4}
          end={2}
          minWidth={18}
          height={18}
          paddingHorizontal={4}
          borderRadius={999}
          backgroundColor="bgInverse"
          alignItems="center"
          justifyContent="center"
          aria-hidden
        >
          <Text color="fgInverse" fontSize={11} fontWeight="700">
            {badge}
          </Text>
        </YStack>
      ) : null}
    </XStack>
  );
};
