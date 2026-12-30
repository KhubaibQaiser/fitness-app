'use client';

import { View } from 'tamagui';
import type { ClientPageSection } from '../client-page-section';
import { ClientPageMetricSkeleton } from './client-page-metric-skeleton';
import { ClientPagePlanSkeleton } from './client-page-plan-skeleton';
import { ClientPageProgressSkeleton } from './client-page-progress-section/components/client-page-progress-skeleton';

/**
 * Loading (design 6.1): the page's own blocks breathing, in its one column (layout v3), each the size of the loaded
 * part it stands for: the name and the sections; then Overview's step plate and figure, Progress's metric and plot,
 * or Plan's head, kcal, bar, key and action. Nothing is drawn under the figure or the plan's action, so a hard load
 * moves nothing and the rest fills when the data arrives (O418). No spinner.
 */
export const ClientPageSkeleton = ({ section }: { section: ClientPageSection }) => (
  <View className="sk pg" aria-hidden>
    <View className="in" style={{ gridColumn: '1/-1' }}>
      <i style={{ width: '52%', height: 39, marginTop: 4 }} />
      <i className="sks" style={{ height: 40, borderRadius: 17, margin: '12px -12px 8px' }} />
    </View>
    {section === 'progress' ? (
      <View className="r-main">
        <ClientPageProgressSkeleton />
      </View>
    ) : section === 'plan' ? (
      <View className="r-main">
        <ClientPagePlanSkeleton />
      </View>
    ) : (
      <>
        <View className="r-step">
          <i className="skst" />
        </View>
        <View className="r-fig in">
          <ClientPageMetricSkeleton />
          <i className="skf" />
          <View className="skpc">
            <i />
            <i />
          </View>
        </View>
      </>
    )}
  </View>
);
