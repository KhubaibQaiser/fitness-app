'use client';

import type { ViewStyle } from 'react-native';
import { View } from 'tamagui';

/** The meals' skeleton (design 6, Loading): three times a title block over a 128 tall well. */
export const PlanDeckSkeletonMeals = ({ n }: { n: number }) => {
  const style: ViewStyle & { '--n': number } = { '--n': n };
  return (
    <View className="skel r-main" aria-hidden style={style}>
      {[0, 1, 2].map((k) => (
        <View key={k}>
          <i style={{ width: '34%', height: 24, margin: '0 var(--in) 6px' }} />
          <i style={{ height: 128, borderRadius: 16, marginBottom: 12 }} />
        </View>
      ))}
    </View>
  );
};
