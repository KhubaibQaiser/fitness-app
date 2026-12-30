'use client';

import type { ReactNode } from 'react';
import { Animated } from 'react-native';
import { YStack } from 'tamagui';
import { usePulseOpacity } from './use-skeleton-pulse';

type SkeletonProps = {
  width?: number | `${number}%`;
  height?: number;
  borderRadius?: number | 'radiusControl' | 'radiusCard';
  flex?: number;
  children?: ReactNode;
};

/** Pulsing bone. Pass children to size the bone to real chrome (chips, buttons). */
export const Skeleton = ({
  width,
  height,
  borderRadius = 'radiusControl',
  flex,
  children,
}: SkeletonProps) => {
  const opacity = usePulseOpacity();
  // A percent resolves against the parent, so the wrapper takes it and the bone fills the wrapper: inside a
  // content-sized wrapper a percent-wide bone was 0 wide.
  const percent = typeof width === 'string';

  return (
    <Animated.View
      style={{
        opacity,
        ...(flex !== undefined ? { flex } : null),
        ...(percent ? { width } : null),
        ...(children !== undefined ? { alignSelf: 'flex-start' as const } : null),
      }}
    >
      {children ?? (
        <YStack
          width={percent ? '100%' : width}
          height={height}
          borderRadius={borderRadius}
          // The kit sheet's and Today's `.sk` (O66): `bg.hover`, since `bg.sunken` is darker.
          backgroundColor="bgHover"
          flex={flex}
        />
      )}
    </Animated.View>
  );
};
