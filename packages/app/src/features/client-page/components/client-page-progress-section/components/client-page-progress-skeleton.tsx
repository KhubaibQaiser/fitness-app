'use client';

import { View } from 'tamagui';
import { ClientPageMetricSkeleton } from '../../client-page-metric-skeleton';

/**
 * Progress loading (design 6, row 20): the metric, the caption row and the plot, text-inset, each the size of the
 * loaded part (the plot's height is set by CSS, 176 and 264 from 1024). The legend, the pace and the record under the
 * plot are not drawn; they fill when the data arrives (O418). No spinner.
 */
export const ClientPageProgressSkeleton = () => (
  <View className="sk in" aria-hidden>
    <ClientPageMetricSkeleton className="skpm" />
    <i className="skq" />
    <i className="qskp" />
  </View>
);
