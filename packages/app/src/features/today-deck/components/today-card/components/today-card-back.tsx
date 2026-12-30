'use client';

import { memo } from 'react';
import { Text, View } from 'react-native';
import type { GlassDeckColors } from '@gymos/ui';
import { gdText } from '../../../../../glass-deck/gd-text';
import type { DeckClient } from '../../../today-deck-data';
import type { shortCard } from '../../../today-deck-layout';
import { TodayWells } from '../../today-wells';

/**
 * The card's back (design.md 3.7, phone only): the client's name in the strip, then the three wells. A
 * shorter card drops parts by its height; a long note is clipped by the card's edge. The card draws the turn
 * button over the strip (`TodayTurnSeat`). Memoised like the front, so a turn or skip does not redraw it.
 */
export const TodayCardBack = memo(function TodayCardBack({
  client,
  c,
  short,
}: {
  client: DeckClient;
  c: GlassDeckColors;
  short: ReturnType<typeof shortCard>;
}) {
  return (
    <>
      <View
        style={{
          height: 36,
          // The side is a column with gap 8 in both drawings: the wells start 8 under the strip.
          marginBottom: 8,
          marginHorizontal: 12,
          flexDirection: 'row',
          alignItems: 'center',
          flexShrink: 0,
        }}
      >
        <Text
          numberOfLines={1}
          style={[gdText('cardBackName', 'phone'), { color: c.ink, flexShrink: 1, paddingEnd: 32 }]}
        >
          {client.name}
        </Text>
      </View>
      <TodayWells
        client={client}
        bp="phone"
        back
        drops={{
          secondNote: short.backNoSecondNote,
          fourthWeighIn: short.backThreeWeighIns,
          plan: short.backNoPlan,
          notes: short.backNoNotes,
        }}
      />
    </>
  );
});
