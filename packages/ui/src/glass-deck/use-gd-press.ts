'use client';

import { useState } from 'react';
import type { ViewStyle } from 'react-native';
import { useReducedMotion } from '../motion/use-reduced-motion';
import { gdPressLook, gdPressTransition } from './gd-press';
import { gdSpringEasing } from './gd-spring-curve';

/**
 * Web press (10.3): put `style` on the control and call `onPressIn` / `onPressOut` from its pointer events.
 * Scale .96 in 80 ms, back over 420 ms on the control spring's curve; reduced motion dims to .8 instead.
 */
export const useGdPress = () => {
  const reduced = useReducedMotion();
  const [pressed, setPressed] = useState(false);
  const { scale, opacity } = gdPressLook(pressed, reduced);
  // CSS declarations: React Native Web writes them through, `transition` included. The type is the
  // native hook's too, so one consumer file compiles against both.
  const style = {
    transform: scale === 1 ? 'none' : `scale(${scale})`,
    opacity,
    transition: gdPressTransition(pressed, reduced, gdSpringEasing('control')),
  } as unknown as ViewStyle;
  return { style, onPressIn: () => setPressed(true), onPressOut: () => setPressed(false) };
};
