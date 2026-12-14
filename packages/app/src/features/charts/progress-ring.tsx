'use client';

import { Circle, Svg } from 'react-native-svg';
import { Text, YStack } from 'tamagui';
import { gdSvgPaint, Muted } from '@gymos/ui';
import { useProgressRingColours } from './use-progress-ring-colours';

export const ProgressRing = ({
  value,
  max = 100,
  size = 120,
  strokeWidth = 8,
  label,
  tone = 'primary',
}: {
  value: number;
  max?: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
  tone?: 'primary' | 'success' | 'danger' | 'warning';
}) => {
  const colours = useProgressRingColours(tone);
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const pct = Math.min(Math.max(value / max, 0), 1);
  const offset = circumference * (1 - pct);

  return (
    <YStack alignItems="center" justifyContent="center" width={size} height={size}>
      <Svg width={size} height={size}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          {...gdSvgPaint({ stroke: colours.track })}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          {...gdSvgPaint({ stroke: colours.stroke })}
          strokeWidth={strokeWidth}
          fill="none"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={offset}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <YStack position="absolute" alignItems="center" gap={2}>
        <Text
          fontFamily="mono"
          fontSize={size > 100 ? 24 : 18}
          fontWeight="700"
          color="color"
          letterSpacing="-0.5px"
        >
          {Math.round(pct * 100)}%
        </Text>
        {label ? (
          <Muted fontSize={10} textTransform="uppercase" letterSpacing="0.8px">
            {label}
          </Muted>
        ) : null}
      </YStack>
    </YStack>
  );
};
