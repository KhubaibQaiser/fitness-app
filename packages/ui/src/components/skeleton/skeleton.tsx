'use client';

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  type ComponentProps,
  type ReactNode,
} from 'react';
import { Animated } from 'react-native';
import { YStack } from 'tamagui';
import { useReducedMotion } from '../../motion/use-reduced-motion';

const PulseContext = createContext<Animated.Value | null>(null);

const usePulseLoop = (opacity: Animated.Value, active: boolean) => {
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (!active) return;
    if (reduceMotion) {
      opacity.setValue(0.65);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.8,
          duration: 700,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.45,
          duration: 700,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [active, opacity, reduceMotion]);
};

const usePulseOpacity = (): Animated.Value => {
  const shared = useContext(PulseContext);
  const local = useRef(new Animated.Value(0.45)).current;
  usePulseLoop(local, shared === null);
  return shared ?? local;
};

/** One pulse drives every bone in the region — cheaper than per-bone loops. */
export const SkeletonRegion = ({
  children,
  label = 'Loading',
  gap,
}: {
  children: ReactNode;
  label?: string;
  gap?: ComponentProps<typeof YStack>['gap'];
}) => {
  const opacity = useRef(new Animated.Value(0.45)).current;
  usePulseLoop(opacity, true);

  return (
    <PulseContext.Provider value={opacity}>
      <YStack width="100%" gap={gap} role="status" aria-busy aria-live="polite" aria-label={label}>
        {children}
      </YStack>
    </PulseContext.Provider>
  );
};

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

export const SkeletonCircle = ({ size }: { size: number }) => (
  <Skeleton width={size} height={size} borderRadius={999} />
);
