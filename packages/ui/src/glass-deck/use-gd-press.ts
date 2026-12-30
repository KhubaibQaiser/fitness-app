'use client';

import { useState } from 'react';
import type { ViewStyle } from 'react-native';
import { useReducedMotion } from '../motion/use-reduced-motion';
import { gdPressWebStyle } from './gd-press';
import { gdSpringEasing } from './gd-spring-curve';

/**
 * Web press (10.3): put `style` on the control and call `onPressIn` / `onPressOut` from its pointer events.
 * Scale .96 in 80 ms, back over 420 ms on the control spring's curve; reduced motion dims to .8 instead.
 */
export const useGdPress = () => {
  const reduced = useReducedMotion();
  const [pressed, setPressed] = useState(false);
  // React Native Web writes the CSS transition through this style.
  const style: ViewStyle = gdPressWebStyle(pressed, reduced, gdSpringEasing('control'));
  return { style, onPressIn: () => setPressed(true), onPressOut: () => setPressed(false) };
};
