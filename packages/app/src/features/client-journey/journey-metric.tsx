'use client';

import { Muted, Text, XStack, YStack } from '@gymos/ui';

export const JourneyMetric = ({
  label,
  value,
  unit,
}: {
  label: string;
  value: string;
  unit?: string;
}) => (
  <YStack gap={2} flex={1} minWidth={72}>
    <Muted
      fontSize={10}
      lineHeight="12px"
      fontWeight="600"
      textTransform="uppercase"
      letterSpacing="0.8px"
    >
      {label}
    </Muted>
    <XStack alignItems="baseline" gap="1" flexWrap="wrap">
      <Text fontFamily="mono" fontSize="statMd" lineHeight="statMd" fontWeight="600" color="color">
        {value}
      </Text>
      {unit !== undefined ? (
        <Muted fontSize="captionDefault" lineHeight="captionDefault" fontWeight="500">
          {unit}
        </Muted>
      ) : null}
    </XStack>
  </YStack>
);
