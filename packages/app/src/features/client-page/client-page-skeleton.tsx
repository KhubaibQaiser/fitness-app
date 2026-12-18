'use client';

import { View } from 'tamagui';
import { ClientPageProgressSkeleton } from './client-page-progress-skeleton';
import type { ClientPageSection } from './client-page-section';

/**
 * Loading (design 6.1): the page's own blocks breathing, in its one column (layout v3): the name, the sections, a
 * step, the figure and the 156 block of the details; on Progress the section's own blocks in their place, so a hard
 * load of `/progress` lands with nothing moving. No spinner.
 */
export const ClientPageSkeleton = ({ section }: { section: ClientPageSection }) => (
  <View className="sk pg" aria-hidden>
    <View className="in" style={{ gridColumn: '1/-1' }}>
      <i style={{ width: '52%', height: 36, marginTop: 4 }} />
      <i className="sks" style={{ height: 40, borderRadius: 17, margin: '12px -12px 8px' }} />
    </View>
    {section === 'progress' ? (
      <View className="r-main">
        <ClientPageProgressSkeleton />
      </View>
    ) : (
      <>
        <View className="r-step">
          <i style={{ height: 120, borderRadius: 20, marginBottom: 12 }} />
        </View>
        <View className="r-fig in">
          <i style={{ width: '44%', height: 44 }} />
          <i style={{ height: 150, marginTop: 20 }} />
          <i style={{ width: '70%', height: 16, marginTop: 16 }} />
        </View>
        <View className="r-main">
          <i style={{ height: 156, borderRadius: 16 }} />
        </View>
      </>
    )}
  </View>
);
