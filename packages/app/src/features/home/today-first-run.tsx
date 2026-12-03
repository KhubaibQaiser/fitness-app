'use client';

import {
  Card,
  EmptyState,
  GhostButton,
  Icon,
  IllustrationNoClients,
  Plus,
  PrimaryButton,
  YStack,
} from '@gymos/ui';

/**
 * First run, 0 clients: F8's illustration in one centred card (the mock's `.solo-card`, 560 px at most,
 * 40 px down, 24 on phones); the top line, chips and rail are hidden (choice 7a).
 */
export const TodayFirstRun = ({ open }: { open: (href: string) => void }) => (
  <Card width="100%" maxWidth={560} alignSelf="center" marginTop="24px tablet:40px desktop:40px">
    <EmptyState
      icon={<IllustrationNoClients />}
      title="No clients yet"
      titleRole="title"
      hint="Add your first client to start their check‑ins and plans."
      action={
        // The mock's `.empty` gap: 10 px between the button and the link.
        <YStack gap={10} alignItems="center">
          <PrimaryButton
            // The mock's `.btn .ic`: 18 px, in the label's colour.
            icon={<Icon icon={Plus} size={18} color="actionFg" />}
            onPress={() => open('/clients/new')}
          >
            Add your first client
          </PrimaryButton>
          {/* The mock's `.tlink` is 44 px at every width; the kit's face is 40 from 744 px. */}
          <YStack minHeight={44} justifyContent="center">
            <GhostButton onPress={() => open('/tools/targets')}>
              See how targets are calculated
            </GhostButton>
          </YStack>
        </YStack>
      }
    />
  </Card>
);
