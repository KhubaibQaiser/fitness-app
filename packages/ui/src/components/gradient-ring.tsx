'use client';

import type { ReactNode } from 'react';
import { Circle, Defs, LinearGradient, Stop, Svg } from 'react-native-svg';
import { Text, YStack } from 'tamagui';
import { gdSvgPaint } from '../glass-deck/gd-svg-paint';
import { useThemeColours } from './use-theme-colours';

export type GradientRingRole = 'coach' | 'client' | 'milestone';

type GradientRingProps = {
  id: string;
  value: number;
  size?: number;
  stroke?: number;
  role?: GradientRingRole;
  children?: ReactNode;
};

/** The theme keys of each role's gradient ends. */
const ROLE_KEYS = {
  coach: ['gradientStart', 'gradientEnd'],
  client: ['clientGradientStart', 'clientGradientEnd'],
  milestone: ['milestoneStroke1', 'milestoneStroke2'],
} as const;

const clampPct = (value: number): number => Math.min(Math.max(value, 0), 100);

export const GradientRing = ({
  id,
  value,
  size = 64,
  stroke = 6,
  role = 'coach',
  children,
}: GradientRingProps) => {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const pct = clampPct(value);
  const offset = circumference * (1 - pct / 100);
  const gradientId = `ring-${id}`;

  const [startKey, endKey] = ROLE_KEYS[role];
  const colours = useThemeColours([startKey, endKey, 'track']);
  const start = colours[startKey];
  const end = colours[endKey];
  const track = colours.track;

  return (
    <YStack width={size} height={size} alignItems="center" justifyContent="center" flexShrink={0}>
      <Svg width={size} height={size}>
        <Defs>
          <LinearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" {...gdSvgPaint({ stopColor: start })} />
            <Stop offset="100%" {...gdSvgPaint({ stopColor: end })} />
          </LinearGradient>
        </Defs>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          {...gdSvgPaint({ stroke: track })}
          strokeWidth={stroke}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={`url(#${gradientId})`}
          strokeWidth={stroke}
          fill="none"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={offset}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <YStack position="absolute" alignItems="center" justifyContent="center">
        {children !== undefined ? (
          children
        ) : (
          <Text fontFamily="mono" fontSize={size > 80 ? 18 : 14} fontWeight="600" color="color">
            {Math.round(pct)}%
          </Text>
        )}
      </YStack>
    </YStack>
  );
};
