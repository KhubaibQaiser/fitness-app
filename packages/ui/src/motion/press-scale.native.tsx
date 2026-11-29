'use client';

import { Pressable } from 'react-native';
import Animated from 'react-native-reanimated';
import type { PressScaleProps } from './types';
import { usePressScale } from './use-press-scale.native';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** Native: scale on iOS, ripple on Android. Never fires a haptic: taps don't get one. */
export const PressScale = ({
  children,
  onPress,
  variant = 'button',
  disabled = false,
  label,
  role = 'button',
}: PressScaleProps) => {
  const { style, ripple, onPressIn, onPressOut } = usePressScale(variant);
  return (
    <AnimatedPressable
      role={role}
      disabled={disabled}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      {...(onPress !== undefined ? { onPress } : null)}
      {...(label !== undefined ? { accessibilityLabel: label } : null)}
      {...(ripple !== undefined ? { android_ripple: ripple } : null)}
      style={style}
    >
      {children}
    </AnimatedPressable>
  );
};
