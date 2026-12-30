'use client';

import { View } from 'react-native';
import type { DeckLayout } from '../../today-deck-layout';
import { useTodayStack, type StackEnv } from '../../use-today-stack';
import { TodayCard } from '../today-card/today-card';

export type TodayStackProps = { env: StackEnv; layout: DeckLayout };

/**
 * The stack (design.md 3.5): the top card and three behind it, plus any card still leaving. The deck takes
 * the pointer for the drag; each card draws its own depth.
 */
export const TodayStack = ({ env, layout }: TodayStackProps) => {
  const stack = useTodayStack(env);
  const { turn } = stack;
  return (
    <View ref={stack.deck} style={{ position: 'absolute', top: 0, bottom: 0, start: 0, end: 0 }}>
      {stack.cards
        .slice()
        .reverse()
        .map((s) => (
          <TodayCard
            key={s.key}
            cardKey={s.key}
            client={s.client}
            depth={s.depth}
            gone={s.gone}
            deal={s.deal}
            layout={layout}
            stamped={env.moment?.id === s.client.id}
            flipped={s.depth === 0 && !s.gone && turn.flipped}
            turning={s.depth === 0 && !s.gone && turn.turning}
            registry={stack.registry}
            turnRefs={s.depth === 0 && !s.gone ? turn.refs : null}
            onTurn={() => turn.turn(1)}
            reduced={env.reduced}
          />
        ))}
    </View>
  );
};
