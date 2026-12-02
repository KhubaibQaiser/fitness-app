'use client';

import { EmptyState, GhostButton, IllustrationNoClients, PrimaryButton, YStack } from '@gymos/ui';

/** First run, 0 clients: F8's illustration; the top line, chips and rail are hidden (choice 7a). */
export const TodayFirstRun = ({ open }: { open: (href: string) => void }) => (
  <EmptyState
    icon={<IllustrationNoClients />}
    title="No clients yet"
    hint="Add your first client to start their check‑ins and plans."
    action={
      <YStack gap="2" alignItems="center">
        <PrimaryButton onPress={() => open('/clients/new')}>Add your first client</PrimaryButton>
        <GhostButton onPress={() => open('/tools/targets')}>
          See how targets are calculated
        </GhostButton>
      </YStack>
    }
  />
);
