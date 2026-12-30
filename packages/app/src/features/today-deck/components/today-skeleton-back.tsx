'use client';

import { View } from 'react-native';
import { GlassDeckSurface } from '@gymos/platform';
import { GdSkeletonBlock } from '../../../glass-deck/gd-skeleton-block/gd-skeleton-block';
import { gdText } from '../../../glass-deck/gd-text';
import { depthPlace } from '../today-native-frames';

export type TodaySkeletonBackProps = { depth: 1 | 2; pad: number };

// The strip's name (`kindLabel`) and status (`caption`) are both 20 px line boxes on the phone.
const NAME_LINE = gdText('kindLabel', 'phone').lineHeight ?? 20;
const STATUS_LINE = gdText('caption', 'phone').lineHeight ?? 20;

/**
 * A card behind the waiting front (O235): placed as the loaded card at the same depth is (36 px up per step,
 * 5.5% smaller, from the top centre) on the same glass, so its 36 px strip shows where the loaded strip does,
 * with a name bar on the left and a status bar on the right. The front skeleton covers the rest.
 */
export const TodaySkeletonBack = ({ depth, pad }: TodaySkeletonBackProps) => {
  const place = depthPlace(depth);
  return (
    <View
      testID={`today-skeleton-card-${depth}`}
      style={{
        position: 'absolute',
        top: 0,
        bottom: 0,
        start: 0,
        end: 0,
        transformOrigin: '50% 0%',
        transform: [{ translateY: place.y }, { scale: place.scale }],
      }}
    >
      <GlassDeckSurface
        depth="far"
        {...(depth === 2 ? { tint: 'gd2' as const } : {})}
        radius={28}
        style={{ flex: 1, paddingHorizontal: pad, flexDirection: 'column' }}
      >
        <View
          style={{
            height: 36,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
          }}
        >
          <GdSkeletonBlock width="40%" height={NAME_LINE} />
          <GdSkeletonBlock width="24%" height={STATUS_LINE} />
        </View>
      </GlassDeckSurface>
    </View>
  );
};
