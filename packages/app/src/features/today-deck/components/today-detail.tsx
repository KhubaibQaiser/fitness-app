'use client';

import { View } from 'react-native';
import { GlassDeckSurface } from '@gymos/platform';
import type { GdBreakpoint } from '@gymos/ui';
import type { DeckClient } from '../today-deck-data';
import { tr } from '../today-motion-style';
import { useDetailSwap } from '../use-detail-swap';
import { TodayWells } from './today-wells';

export type TodayDetailProps = {
  client: DeckClient | null;
  loading: boolean;
  bp: GdBreakpoint;
  reduced: boolean;
};

/**
 * Desktop: the top client's earlier weigh-ins, notes and plan beside the stack (design.md 3.7), the same
 * wells as the card's back, and only what the front does not say (no name). Far glass, radius 28, padding
 * 12. When the top card changes the content fades toward 0 and is replaced 120 ms in.
 */
export const TodayDetail = ({ client, loading, bp, reduced }: TodayDetailProps) => {
  const { shown, fading } = useDetailSwap(client, reduced);
  return (
    <View role="complementary" aria-label="Client detail" style={{ marginTop: 12, flexShrink: 1 }}>
      <GlassDeckSurface
        depth="far"
        radius={28}
        style={{ padding: 12, minHeight: loading ? 336 : undefined }}
      >
        <View
          key={shown?.id ?? 'none'}
          style={[{ gap: 8, opacity: fading ? 0 : 1 }, tr('fade', reduced)]}
        >
          {shown === null ? null : <TodayWells client={shown} bp={bp} back={false} />}
        </View>
      </GlassDeckSurface>
    </View>
  );
};
