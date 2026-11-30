'use client';

import { formatRestrictionLabel } from '@gymos/core/nutrition';
import { Avatar, StatusChip, Text, XStack } from '@gymos/ui';
import { useClientDetail } from '../../api';

/**
 * A phone task screen's client line (F6 requirement 2): who the task is for, with a chip per severe
 * allergy. It draws once the client has loaded; the screen under it shows that same query's error.
 */
export const TaskClientLine = ({ clientId }: { clientId: string }) => {
  const detail = useClientDetail(clientId);
  if (!detail.data) return null;
  const { client, dietaryProfile } = detail.data;
  const severe = (dietaryProfile?.restrictions ?? []).filter((r) => r.type === 'ALLERGY_SEVERE');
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
