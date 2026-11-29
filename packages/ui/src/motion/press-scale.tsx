'use client';

import { Pressable } from 'react-native';
import type { PressScaleProps } from './types';

/**
 * Web: React Native Web's Pressable (focus, keyboard, role) with CSS `:active` scaling in 80 ms and
 * releasing over 220 ms `emphasized`, the web stand-in for the `snappy` spring. Reduced motion keeps
 * the scale at 1. Never fires a haptic: taps don't get one.
 */
export const PressScale = ({
  children,
  onPress,
  variant = 'button',
  disabled = false,
  label,
  role = 'button',
}: PressScaleProps) => (
  <Pressable
    role={role}
    disabled={disabled}
    {...(onPress !== undefined ? { onPress } : null)}
    {...(label !== undefined ? { 'aria-label': label } : null)}
    // React Native Web writes dataSet as data-* attributes; React Native's types don't list it.
    {...{ dataSet: { motionPress: variant } }}
  >
    {children}
  </Pressable>
);
