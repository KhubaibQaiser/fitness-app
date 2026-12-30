import Animated from 'react-native-reanimated';
import { GlassDeckSurface } from '@gymos/platform';
import { GLASS_TINTS } from '@gymos/ui';
import type { DeckClient } from '../../../today-deck-data';
import type { DeckLayout } from '../../../today-deck-layout';
import type { TodayCardEnv, TodayCardModel } from '../../../use-today-card.native';
import { TodayBand } from '../../today-band.native';
import { TodayTurnButton } from '../../today-turn-seat/components/today-turn-button';
import { TodayTurnSeat } from '../../today-turn-seat/today-turn-seat';
import { TodayCardBack } from './today-card-back';
import { TodayCardFront } from './today-card-front';

const FILL = {
  position: 'absolute',
  top: 0,
  bottom: 0,
  start: 0,
  end: 0,
  borderRadius: 28,
} as const;
const SIDE = {
  ...FILL,
  overflow: 'hidden',
  flexDirection: 'column',
  backfaceVisibility: 'hidden',
} as const;
const GLINT = { position: 'absolute', top: 0, bottom: 0, start: 0, width: '60%' } as const;

/**
 * Native: the card's two sides (design.md 3.6 to 3.8, 5.6). While it turns each side draws on frozen glass
 * (`g2f`) and turns on its own in perspective, with its band of light; the back is drawn only while shown or
 * turning. The turn buttons take the turn hook's refs, so focus moves to the other side's button on landing.
 */
export const TodayCardSides = ({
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
  const front = env.top && !env.gone;
  const { c, mode, turning, flipped } = card;
  const turn = (back: boolean) => (
    <TodayTurnSeat inset={back ? 12 : 0}>
      <TodayTurnButton
        ref={front ? (back ? env.turn.refs.b : env.turn.refs.a) : undefined}
        name={client.name}
        back={back}
        c={c}
        field={GLASS_TINTS[mode].field}
        disabled={!front}
        reduced={env.reduced}
        onPress={env.onTurn}
      />
    </TodayTurnSeat>
  );
  const showBack = flipped || turning || (front && env.turn.fading);
  return (
    <>
      <Animated.View
        accessibilityElementsHidden={flipped}
        importantForAccessibility={flipped ? 'no-hide-descendants' : 'auto'}
        // The hidden side stays laid over the shown one; it must not take the shown side's presses.
        pointerEvents={flipped ? 'none' : 'auto'}
        style={[
          SIDE,
          { paddingHorizontal: layout.cardPad, paddingBottom: layout.cardPad },
          card.sideA,
        ]}
      >
        {turning ? <GlassDeckSurface depth="mid" tint="g2f" radius={28} style={FILL} /> : null}
        <Animated.View style={[{ flex: 1, minHeight: 0 }, card.dim]}>
          <TodayCardFront
            client={client}
            bp={layout.bp}
            c={c}
            front={front}
            short={card.short}
            drawn={front}
            reduced={env.reduced}
          />
          {turn(false)}
        </Animated.View>
        <Animated.View pointerEvents="none" style={[GLINT, card.glintA]}>
          <TodayBand id={`gd-glint-a-${client.id}`} color={c.edgeHi} mid={0.5} />
        </Animated.View>
      </Animated.View>
      <Animated.View
        accessibilityElementsHidden={!flipped}
        importantForAccessibility={flipped ? 'auto' : 'no-hide-descendants'}
        pointerEvents={flipped ? 'auto' : 'none'}
        style={[SIDE, { paddingHorizontal: 12, paddingBottom: 12 }, card.sideB]}
      >
        {turning ? <GlassDeckSurface depth="mid" tint="g2f" radius={28} style={FILL} /> : null}
        {showBack ? (
          <Animated.View style={[{ flex: 1, minHeight: 0 }, card.dim]}>
            <TodayCardBack client={client} c={c} short={card.short} />
            {turn(true)}
          </Animated.View>
        ) : null}
        <Animated.View pointerEvents="none" style={[GLINT, card.glintB]}>
          <TodayBand id={`gd-glint-b-${client.id}`} color={c.edgeHi} mid={0.5} />
        </Animated.View>
      </Animated.View>
    </>
  );
};
