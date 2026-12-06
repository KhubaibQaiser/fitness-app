'use client';

import { View } from 'react-native';
import { GlassDeckSurface } from '@gymos/platform';
import { GdSkeletonBlock } from '../../glass-deck/gd-skeleton-block';
import { tr } from './today-motion-style';

export type TodayCardSkeletonProps = { pad: number; fading: boolean; reduced: boolean };

/**
 * The card's waiting shape (design.md 4.1): the card's own lines as breathing blocks on near glass, shown
 * after 150 ms, kept at least 400 ms, faded out over 240 ms as the deck deals.
 */
export const TodayCardSkeleton = ({ pad, fading, reduced }: TodayCardSkeletonProps) => (
  <View
    aria-hidden
    style={[
      { position: 'absolute', top: 0, bottom: 0, start: 0, end: 0, opacity: fading ? 0 : 1 },
      tr('fade', reduced),
    ]}
  >
    <GlassDeckSurface
      depth="mid"
      radius={28}
      style={{ flex: 1, padding: pad, paddingTop: pad - 4, flexDirection: 'column' }}
    >
      <GdSkeletonBlock width="30%" height={16} />
      <View style={{ height: 20 }} />
      <GdSkeletonBlock width="64%" height={32} />
      <View style={{ height: 14 }} />
      <GdSkeletonBlock width="92%" height={16} />
      <View style={{ height: 8 }} />
      <GdSkeletonBlock width="60%" height={16} />
      <View style={{ height: 20 }} />
      <GdSkeletonBlock width="40%" height={44} />
      <View style={{ flex: 1, marginTop: 24, minHeight: 24, overflow: 'hidden' }}>
        <GdSkeletonBlock width="100%" height={400} />
      </View>
      <View style={{ height: 16 }} />
      <GdSkeletonBlock width="84%" height={14} />
    </GlassDeckSurface>
  </View>
);
