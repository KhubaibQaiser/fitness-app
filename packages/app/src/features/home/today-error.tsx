'use client';

import { Card, EmptyState, IllustrationError, PrimaryButton } from '@gymos/ui';

/**
 * Load failed, in the first run's card (the mock's `.err-card`): says what failed and what to do; it
 * doesn't blame the connection. Retry is the one primary button.
 */
export const TodayError = ({ retry }: { retry: () => void }) => (
  <Card
    role="alert"
    width="100%"
    maxWidth={560}
    alignSelf="center"
    marginTop="24px tablet:40px desktop:40px"
  >
    <EmptyState
      icon={<IllustrationError />}
      title="Couldn't load Today"
      titleRole="title"
      hint="Try again in a moment."
      action={<PrimaryButton onPress={retry}>Retry</PrimaryButton>}
    />
  </Card>
);
