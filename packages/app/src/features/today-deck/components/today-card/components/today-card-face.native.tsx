import Animated from 'react-native-reanimated';
import { GlassDeckSurface } from '@gymos/platform';
import { GLASS_TINTS } from '@gymos/ui';
import { KIND_COPY } from '../../../today-deck-copy';
import type { DeckClient } from '../../../today-deck-data';
import type { DeckLayout } from '../../../today-deck-layout';
import type { TodayCardEnv, TodayCardModel } from '../../../use-today-card.native';
import { TodayDoneStamp } from '../../today-done-stamp/today-done-stamp.native';
import { TodayDragStamp } from '../../today-drag-stamp/today-drag-stamp.native';
import { TodayCardSides } from './today-card-sides.native';

const FILL = {
  position: 'absolute',
  top: 0,
  bottom: 0,
  start: 0,
  end: 0,
  borderRadius: 28,
} as const;
const RIM = { ...FILL, borderWidth: 1 } as const;

/**
 * Native: what the face carries (design.md 3.6 to 3.9, 5.6, 5.7): the glass for its depth (fading over
 * 240 ms as it moves up), both sides, the turn's rims, the done stamp and the two drag stamps. The 5% lift of
 * a turn is on this layer, apart from the drag's transform.
 */
export const TodayCardFace = ({
  client,
  layout,
  env,
  card,
}: {
  client: DeckClient;
  layout: DeckLayout;
  env: Omit<TodayCardEnv, 'id'>;
  card: TodayCardModel;
}) => {
  const { c } = card;
  return (
    <Animated.View style={[FILL, card.lift]}>
      <Animated.View style={[FILL, card.glass.near]}>
        <GlassDeckSurface depth="mid" radius={28} style={FILL} />
      </Animated.View>
      <Animated.View style={[FILL, card.glass.far]}>
        <GlassDeckSurface depth="far" radius={28} style={FILL} />
      </Animated.View>
      <Animated.View style={[FILL, card.glass.farther]}>
        <GlassDeckSurface depth="far" tint="gd2" radius={28} style={FILL} />
      </Animated.View>
      <TodayCardSides client={client} layout={layout} env={env} card={card} />
      {card.turning ? (
        <Animated.View pointerEvents="none" style={[RIM, { borderColor: c.edgeHi }, card.rim]} />
      ) : null}
      <TodayDoneStamp
        on={env.stamped}
        c={c}
        shadowNear={card.shadowNear}
        reduced={env.reduced}
        width={card.size.w}
      />
      <TodayDragStamp
        label={KIND_COPY[client.kind].action}
        icon="rightArrow"
        iconAfter
        fill={c.lens}
        ink={c.onLens}
        ring={c.edge}
        shadow={card.shadow}
        bp={layout.bp}
        place={{ start: 16, top: 56, transform: [{ rotate: '-7deg' }] }}
        shown={card.face.actStyle}
      />
      <TodayDragStamp
        label="Skip"
        icon="up"
        iconAfter={false}
        fill={GLASS_TINTS[card.mode].g3}
        ink={c.ink}
        ring={c.edge}
        shadow={card.shadow}
        bp={layout.bp}
        place={{ start: '50%', bottom: 24, transform: [{ translateX: '-50%' }] }}
        shown={card.face.skipStyle}
      />
    </Animated.View>
  );
};
