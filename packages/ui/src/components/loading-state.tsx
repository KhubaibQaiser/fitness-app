import { Spinner, YStack } from 'tamagui';
import { Muted } from './typography';

/** Loading: a status named by its label ("Loading clients"); the spinner draws in the brand's text tone. */
export const LoadingState = ({ label = 'Loading…' }: { label?: string }) => (
  <YStack
    flex={1}
    alignItems="center"
    justifyContent="center"
    gap="3"
    paddingVertical="10"
    role="status"
    aria-live="polite"
    aria-label={label}
    aria-busy
  >
    <Spinner size="large" color="actionText" />
    <Muted>{label}</Muted>
  </YStack>
);
