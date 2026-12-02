'use client';

import { EmptyState, IllustrationError, PrimaryButton, YStack } from '@gymos/ui';

/** Load failed: says what failed and what to do; it doesn't blame the connection. Retry is the one primary button. */
export const TodayError = ({ retry }: { retry: () => void }) => (
  <YStack role="alert">
    <EmptyState
      icon={<IllustrationError />}
      title="Couldn't load Today"
      hint="Try again in a moment."
      action={<PrimaryButton onPress={retry}>Retry</PrimaryButton>}
    />
  </YStack>
);
