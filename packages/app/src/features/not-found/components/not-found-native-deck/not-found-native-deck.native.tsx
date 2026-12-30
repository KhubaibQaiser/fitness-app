import { Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { NOT_FOUND_DECK } from '../../not-found-spec';
import type { NotFoundNativeModel } from '../../use-not-found-native.native';
import { NotFoundNativeCard } from './components/not-found-native-card.native';

/**
 * Native: the deck with its top card missing (inbox 5.12), hidden from assistive technology: the back card on
 * `gd2`, the middle on `g1`, and the empty place, a dashed outline holding "404". Web: `not-found-deck.tsx`.
 */
export const NotFoundNativeDeck = ({ m }: { m: NotFoundNativeModel }) => {
  const { deck } = m.sizes;
  const r = NOT_FOUND_DECK.radius;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: deck.width,
        height: deck.height,
        marginTop: deck.above,
        marginBottom: deck.below,
      }}
    >
      <NotFoundNativeCard
        strip={NOT_FOUND_DECK.back.strip}
        tint="gd2"
        height={deck.height}
        look={m.look}
        deal={m.deal.back}
      />
      <NotFoundNativeCard
        strip={NOT_FOUND_DECK.middle.strip}
        tint="g1"
        height={deck.height}
        look={m.look}
        deal={m.deal.middle}
      />
      <Animated.View
        style={[
          {
            position: 'absolute',
            inset: 0,
            borderRadius: r,
            alignItems: 'center',
            justifyContent: 'center',
          },
          m.deal.slot,
        ]}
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
      </Animated.View>
    </View>
  );
};
