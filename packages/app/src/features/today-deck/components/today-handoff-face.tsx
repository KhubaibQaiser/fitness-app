'use client';

import { View } from 'react-native';
import type { DeckClient } from '../today-deck-data';
import type { DeckLayout } from '../today-deck-layout';
import { useTodayHandoffFace } from '../use-today-handoff-face';
import { TodayCardFront } from './today-card/components/today-card-front';
import { TodayTurnButton } from './today-turn-seat/components/today-turn-button';
import { TodayTurnSeat } from './today-turn-seat/today-turn-seat';

const press = () => undefined;

/**
 * The top card's front with no glass of its own, for the panel that arrives from sign-in to wear until the
 * real card takes over in the same box (auth design.md 7.9). It is laid out as `today-card.tsx` lays out a
 * card's front side, and takes no input: the real card is under it.
 */
export const TodayHandoffFace = ({
  client,
  layout,
  height,
}: {
  client: DeckClient;
  layout: DeckLayout;
  /** The slot's height, which decides the lines a short card drops. */
  height: number;
}) => {
  const f = useTodayHandoffFace(height);
  return (
    <View
      aria-hidden
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: 0,
        bottom: 0,
        start: 0,
        end: 0,
        overflow: 'hidden',
        flexDirection: 'column',
        paddingHorizontal: layout.cardPad,
        paddingBottom: layout.cardPad,
      }}
    >
      <View style={{ flex: 1, minHeight: 0 }}>
        <TodayCardFront
          client={client}
          bp={layout.bp}
          c={f.c}
          front
          short={f.short}
          drawn={f.drawn}
          reduced={f.reduced}
        />
        {layout.phone ? (
          <TodayTurnSeat inset={0}>
            <TodayTurnButton
              name={client.name}
              back={false}
              c={f.c}
              field={f.c.field}
              disabled={false}
              reduced={f.reduced}
              onPress={press}
            />
          </TodayTurnSeat>
        ) : null}
      </View>
    </View>
  );
};
