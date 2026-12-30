'use client';

import { View } from 'react-native';
import { GlassDeckSurface } from '@gymos/platform';
import type { GdBreakpoint } from '@gymos/ui';
import { GdSkeletonBlock } from '../../../../../glass-deck/gd-skeleton-block/gd-skeleton-block';
import { gdText } from '../../../../../glass-deck/gd-text';
import { tr } from '../../../today-motion-style';
import { TodaySkeletonBack } from '../../today-skeleton-back';

/** `backs`: how many cards to draw behind the front (O235); the desktop keeps one card. */
export type TodayCardSkeletonProps = {
  bp: GdBreakpoint;
  pad: number;
  fading: boolean;
  reduced: boolean;
  backs: 0 | 1 | 2;
};

const FILL = { position: 'absolute', top: 0, bottom: 0, start: 0, end: 0 } as const;

/**
 * The card's waiting shape (design.md 4.1): the card's own lines as breathing blocks on far glass, with the
 * two cards behind it placed as the loaded deck's, their strips showing (O235). Shown after 150 ms, with
 * no minimum time, faded out over 240 ms as the deck deals.
 */
export const TodayCardSkeleton = ({ bp, pad, fading, reduced, backs }: TodayCardSkeletonProps) => (
  <View aria-hidden style={[{ ...FILL, opacity: fading ? 0 : 1 }, tr('fade', reduced)]}>
    {backs > 1 ? <TodaySkeletonBack depth={2} pad={pad} /> : null}
    {backs > 0 ? <TodaySkeletonBack depth={1} pad={pad} /> : null}
    <View testID="today-skeleton-card-0" style={FILL}>
      <GlassDeckSurface
        depth="far"
        radius={28}
        style={{ flex: 1, padding: pad, paddingTop: 10, flexDirection: 'column' }}
      >
        <GdSkeletonBlock width="30%" height={16} />
        <View
          style={{
            height: gdText('cardName', bp).lineHeight,
            marginTop: 18,
            marginBottom: 12,
            justifyContent: 'center',
          }}
        >
          <GdSkeletonBlock width="64%" height={32} />
        </View>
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
    </View>
  </View>
);
