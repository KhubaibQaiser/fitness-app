import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { GdFarPlate, type GlassLook } from '@gymos/ui';
import { NOT_FOUND_DECK } from '../../../not-found-spec';
import type { useNotFoundDeal } from '../../../use-not-found-deal.native';

/**
 * Native: a card behind the missing one (inbox 5.12): far glass, placed up and smaller from its top centre by
 * the deal's style, with only its top strip showing. Web: `not-found-card.tsx`.
 */
export const NotFoundNativeCard = ({
  strip,
  tint,
  height,
  look,
  deal,
}: {
  strip: number;
  tint: 'g1' | 'gd2';
  height: number;
  look: GlassLook;
  /** The deal's animated pose (translate and scale) and opacity. */
  deal: ReturnType<typeof useNotFoundDeal>['back'];
}) => (
  <Animated.View
    style={[
      { position: 'absolute', top: 0, start: 0, end: 0, height, transformOrigin: '50% 0%' },
      deal,
    ]}
  >
    <View style={{ height: strip, overflow: 'hidden' }}>
      <GdFarPlate look={look} radius={NOT_FOUND_DECK.radius} tint={tint} style={{ height }} />
    </View>
  </Animated.View>
);
