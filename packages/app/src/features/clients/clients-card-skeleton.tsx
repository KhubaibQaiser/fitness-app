'use client';

import { View } from 'react-native';
import { GdSkeletonBlock } from '../../glass-deck/gd-skeleton-block';

/** The desktop card while the roster loads (design.md section 6, state 1): the card's lines as breathing bars. */
export const ClientsCardSkeleton = ({ pad }: { pad: number }) => (
  <View aria-hidden style={{ flex: 1, paddingTop: 14, paddingHorizontal: pad, paddingBottom: pad }}>
    <GdSkeletonBlock width="30%" height={16} />
    <View style={{ height: 20 }} />
    <GdSkeletonBlock width="64%" height={32} />
    <View style={{ height: 14 }} />
    <GdSkeletonBlock width="92%" height={16} />
    <View style={{ height: 20 }} />
    <GdSkeletonBlock width="40%" height={44} />
    <View style={{ flex: 1, maxHeight: 200, marginTop: 24 }}>
      <GdSkeletonBlock width="100%" height="100%" />
    </View>
  </View>
);
