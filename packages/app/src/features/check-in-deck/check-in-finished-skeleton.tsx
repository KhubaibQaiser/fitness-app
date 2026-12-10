'use client';

import { View } from 'tamagui';

/** The finished check-in while it loads (state 1): the strip and a plate, breathing in their own boxes. */
export const CheckInFinishedSkeleton = () => (
  <View className="x">
    <View className="strip">
      <View className="sk" style={{ width: 120, height: 20 }} />
    </View>
    <View className="vd sk" style={{ height: 178 }} />
  </View>
);
