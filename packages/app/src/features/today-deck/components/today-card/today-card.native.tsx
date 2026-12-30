import { GestureDetector } from 'react-native-gesture-handler';
import Animated from 'react-native-reanimated';
import type { DeckClient } from '../../today-deck-data';
import type { DeckLayout } from '../../today-deck-layout';
import { useTodayCard, type TodayCardEnv } from '../../use-today-card.native';
import { TodayCardFace } from './components/today-card-face.native';

export type TodayCardProps = {
  client: DeckClient;
  layout: DeckLayout;
  env: Omit<TodayCardEnv, 'id'>;
};

const FILL = {
  position: 'absolute',
  top: 0,
  bottom: 0,
  start: 0,
  end: 0,
  borderRadius: 28,
} as const;

/**
 * Native: one card of the stack (design.md 3.5 to 3.9, 5.5 to 5.7). The outer view holds its place in the
 * stack, scaled from the top centre; the turn's shadow sits under the face; the face carries the drag and the
 * flight about its point 50% across and 80% down (the centre while it turns). Web: `today-card.tsx`.
 */
export const TodayCard = ({ client, layout, env }: TodayCardProps) => {
  const card = useTodayCard({ ...env, id: client.id });
  const front = env.top && !env.gone;
  return (
    <GestureDetector gesture={card.gesture}>
      <Animated.View
        accessibilityElementsHidden={!front}
        importantForAccessibility={front ? 'auto' : 'no-hide-descendants'}
        pointerEvents={env.depth > 2 || env.gone ? 'none' : 'auto'}
        style={[FILL, { transformOrigin: '50% 0%', zIndex: card.z }, card.place]}
      >
        <Animated.View
          pointerEvents="none"
          style={[FILL, { boxShadow: card.shadowNear }, card.shadowBox]}
        >
          <Animated.View
            style={[FILL, { boxShadow: `0 44px 90px -24px ${card.c.liftSh}` }, card.liftShadow]}
          />
        </Animated.View>
        <Animated.View
          ref={card.face.box}
          onLayout={card.onLayout}
          style={[
            FILL,
            {
              overflow: card.turning ? 'visible' : 'hidden',
              transformOrigin: card.turning ? '50% 50%' : '50% 80%',
            },
            card.face.faceStyle,
          ]}
        >
          <TodayCardFace client={client} layout={layout} env={env} card={card} />
        </Animated.View>
      </Animated.View>
    </GestureDetector>
  );
};
