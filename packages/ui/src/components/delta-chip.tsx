'use client';

import { Text, XStack } from 'tamagui';

export const DeltaChip = ({
  delta,
  goodDirection,
  unit,
}: {
  delta: number;
  goodDirection: 'down' | 'up';
  unit: string;
}) => {
  const isGood = goodDirection === 'down' ? delta <= 0 : delta >= 0;
  const arrow = delta === 0 ? '-' : delta > 0 ? '▲' : '▼';
  return (
    <XStack
      alignSelf="flex-start"
      backgroundColor={isGood ? 'successMuted' : 'dangerMuted'}
      borderRadius={999}
      paddingHorizontal="2-5"
      paddingVertical="1-5"
      accessibilityLabel={`Change ${arrow} ${Math.abs(delta).toFixed(1)} ${unit}`}
    >
      <Text
        color={isGood ? 'statusSuccessWashText' : 'danger'}
        fontSize={12}
        fontWeight="700"
        fontFamily="mono"
      >
        {arrow} {Math.abs(delta).toFixed(1)} {unit}
      </Text>
    </XStack>
  );
};
