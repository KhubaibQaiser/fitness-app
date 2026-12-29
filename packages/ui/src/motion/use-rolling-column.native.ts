'use client';

import { useEffect } from 'react';
import { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { rollOffset } from './rolling-number-columns';
import { easing } from './tokens';

/** A new digit mid-roll retargets from the column's current offset; nothing queues. */
export const useRollingColumn = (digit: number, lineHeight: number, roll: boolean, ms: number) => {
  const offset = useSharedValue(rollOffset(digit, lineHeight));
  useEffect(
    function retargetRollingColumn() {
      const target = rollOffset(digit, lineHeight);
      offset.value = roll
        ? withTiming(target, { duration: ms, easing: Easing.bezier(...easing.ink) })
        : target;
    },
    [digit, lineHeight, roll, ms, offset],
  );
  return useAnimatedStyle(() => ({ transform: [{ translateY: offset.value }] }));
};
