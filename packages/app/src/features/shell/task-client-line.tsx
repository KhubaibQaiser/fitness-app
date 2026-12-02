'use client';

import { formatRestrictionLabel } from '@gymos/core/nutrition';
import { Avatar, ErrorState, StatusChip, Text, XStack, YStack } from '@gymos/ui';
import { useTaskClientLine } from './use-task-client-line';

/**
 * A phone task screen's client line (F6 requirement 2): who the task is for, with a chip per severe
 * allergy. Check-in, vitals and the plan editor don't load the client themselves, so a failed load
 * shows its own error with Try again here rather than hiding the allergies.
 */
export const TaskClientLine = ({ clientId }: { clientId: string }) => {
  const { client, severe, failed, retry } = useTaskClientLine(clientId);
  if (failed) {
    return (
      <YStack paddingHorizontal="4" paddingTop="1" paddingBottom="2">
        <ErrorState
          message="Could not load this client, so their allergies aren't shown."
          retry={retry}
        />
      </YStack>
    );
  }
  if (client === undefined) return null;
  return (
    <XStack
      alignItems="center"
      gap={10}
      flexWrap="wrap"
      paddingHorizontal="4"
      paddingTop="1"
      paddingBottom="2"
    >
      <Avatar id={clientId} name={client.name} size={32} />
      <Text color="fgPrimary" fontWeight="600" numberOfLines={1}>
        {client.name}
      </Text>
      {severe.map((r) => (
        <StatusChip
          key={r.code}
          tone="severeAllergy"
          label={`Severe allergy · ${formatRestrictionLabel(r.code)}`}
        />
      ))}
    </XStack>
  );
};
