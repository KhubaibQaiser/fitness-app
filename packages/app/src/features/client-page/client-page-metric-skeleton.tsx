'use client';

import { View } from 'tamagui';

/**
 * The metric's blocks (design 5.5, 6.1): the number, "kg" and the caption in the metric's own flex row, so the caption
 * wraps under the number exactly where the loaded one does (68 tall on a 390 phone, the number's height from 1024).
 */
export const ClientPageMetricSkeleton = ({ className }: { className?: string }) => (
  <View className={className === undefined ? 'metric skm' : `${className} metric skm`}>
    <i className="skn" />
    <i className="sku" />
    <i className="skc" />
  </View>
);
