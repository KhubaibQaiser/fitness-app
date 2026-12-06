import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { GlassDeckSurface } from '@gymos/platform';
import { GdSkeletonBlock } from '../../glass-deck/gd-skeleton-block';
import type { TodayCardSkeletonProps } from './today-card-skeleton';
import { useTodayFade } from './use-today-fade.native';

/**
 * Native card waiting shape (design.md 4.1): the card's lines as breathing blocks on far glass, faded out
 * over 240 ms as the deck deals. Web: `today-card-skeleton.tsx`.
 */
export const TodayCardSkeleton = ({ pad, fading, reduced }: TodayCardSkeletonProps) => (
  <Animated.View
    accessibilityElementsHidden
    importantForAccessibility="no-hide-descendants"
    style={[
      { position: 'absolute', top: 0, bottom: 0, start: 0, end: 0 },
      useTodayFade(fading ? 0 : 1, reduced),
    ]}
  >
    <GlassDeckSurface
      depth="far"
      radius={28}
      style={{ flex: 1, padding: pad, paddingTop: 10, flexDirection: 'column' }}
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
      <View style={{ flex: 1, marginTop: 24 }}>
        <GdSkeletonBlock width="100%" height="100%" />
      </View>
      <View style={{ height: 16 }} />
      <GdSkeletonBlock width="84%" height={14} />
    </GlassDeckSurface>
  </Animated.View>
);
