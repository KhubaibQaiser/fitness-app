import { Text, YStack } from 'tamagui';
import { OutlineButton } from './outline-button';
import { TYPE_ROLE_STYLES } from './typography';

/** Error: an alert with the message in the danger wash text, and a retry button named by its label. */
export const ErrorState = ({ message, retry }: { message: string; retry?: () => void }) => (
  <YStack
    role="alert"
    backgroundColor="statusDangerWash"
    borderWidth={1}
    borderColor="statusDangerBorder"
    borderRadius={10}
    alignItems="center"
    paddingVertical="6"
    paddingHorizontal="4"
    gap="3"
  >
    <Text
      {...TYPE_ROLE_STYLES.body}
      fontWeight="600"
      color="statusDangerWashText"
      textAlign="center"
    >
      {message}
    </Text>
    {retry ? <OutlineButton onPress={retry}>Try again</OutlineButton> : null}
  </YStack>
);
