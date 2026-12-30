'use client';

import { Text, View } from 'react-native';
import { NotFoundCard } from './components/not-found-card';
import { NOT_FOUND_DECK } from './not-found-spec';
import type { NotFoundScreenModel } from './use-not-found-screen';

/**
 * The deck with its top card missing (5.12), hidden from assistive technology: the back card on `gd2`, the
 * middle on `g1`, and the empty place, a dashed outline holding "404".
 */
export const NotFoundDeck = ({ m }: { m: NotFoundScreenModel }) => {
  const { deck } = m.sizes;
  const r = NOT_FOUND_DECK.radius;
  return (
    <View
      aria-hidden
      style={{
        width: deck.width,
        height: deck.height,
        marginTop: deck.above,
        marginBottom: deck.below,
      }}
    >
      <NotFoundCard
        pose={NOT_FOUND_DECK.back}
        tint="gd2"
        height={deck.height}
        look={m.look}
        cardRef={m.bind('back')}
      />
      <NotFoundCard
        pose={NOT_FOUND_DECK.middle}
        tint="g1"
        height={deck.height}
        look={m.look}
        cardRef={m.bind('middle')}
      />
      <View
        ref={m.bind('slot')}
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: r,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <View
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: r,
            borderWidth: NOT_FOUND_DECK.dash.width,
            borderStyle: 'dashed',
            borderColor: m.c.ink2,
            opacity: NOT_FOUND_DECK.dash.opacity,
          }}
        />
        <Text style={m.text.figure}>404</Text>
      </View>
    </View>
  );
};
