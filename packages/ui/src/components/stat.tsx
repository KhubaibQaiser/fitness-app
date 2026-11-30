'use client';

import { Text, XStack, YStack } from 'tamagui';
import { Muted } from './typography';

export const Stat = ({
  label,
  value,
  hint,
  unit,
  delta,
  deltaTone,
  tone,
  size = 'default',
}: {
  label: string;
  value: string;
  hint?: string;
  unit?: string;
  delta?: string;
  deltaTone?: 'danger' | 'success' | 'muted';
  tone?: 'danger' | 'success' | 'warning';
  size?: 'default' | 'hero';
}) => {
  const valueColor =
    tone === 'danger'
      ? 'danger'
      : tone === 'success'
        ? 'success'
        : tone === 'warning'
          ? 'statusWarningText'
          : 'color';
  const deltaColor =
    deltaTone === 'danger' ? 'danger' : deltaTone === 'success' ? 'success' : 'textMuted';
  const valueFontSize = size === 'hero' ? 38 : 28;
  const valueLineHeight = size === 'hero' ? 44 : 34;

  return (
    <YStack gap="1" width="100%">
      <Muted fontSize={11} textTransform="uppercase" letterSpacing="1.2px" fontWeight="500">
        {label}
      </Muted>
      <XStack alignItems="baseline" gap="1-5" flexWrap="wrap">
        <Text
          fontFamily="mono"
          fontSize={valueFontSize}
          fontWeight="700"
          color={valueColor}
          letterSpacing="-0.5px"
          lineHeight={`${valueLineHeight}px`}
        >
          {value}
        </Text>
        {unit ? (
          <Text fontFamily="body" fontSize={14} color="textMuted">
            {unit}
          </Text>
        ) : null}
        {delta ? (
          <Text fontFamily="body" fontSize={12} fontWeight="500" color={deltaColor}>
            {delta}
          </Text>
        ) : null}
      </XStack>
      {hint ? <Muted fontSize={12}>{hint}</Muted> : null}
    </YStack>
  );
};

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
