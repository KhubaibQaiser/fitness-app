'use client';

import { View } from 'tamagui';

/**
 * Loading (design 6.1): the page's own blocks breathing, on the page's grid: the name, the sections, a step,
 * the figure, the side well. No spinner.
 */
export const ClientPageSkeleton = () => (
  <View className="sk pg" aria-hidden>
    <View className="in" style={{ gridColumn: '1/-1' }}>
      <i style={{ width: '52%', height: 36, marginTop: 4 }} />
      <i style={{ height: 40, borderRadius: 17, margin: '16px -8px 8px' }} />
    </View>
    <View className="r-step">
      <i style={{ height: 120, borderRadius: 20, marginBottom: 12 }} />
    </View>
    <View className="r-fig in">
      <i style={{ width: '44%', height: 44 }} />
      <i style={{ height: 150, marginTop: 20 }} />
      <i style={{ width: '70%', height: 16, marginTop: 16 }} />
    </View>
    <View className="r-side">
      <i style={{ height: 156, borderRadius: 16 }} />
    </View>
  </View>
);
