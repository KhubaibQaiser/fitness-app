import { View } from 'react-native';
import type { DeckLayout } from '../../today-deck-layout';
import { useTodayStack, type StackEnv } from '../../use-today-stack.native';
import { TodayCard } from '../today-card/today-card.native';

export type TodayStackProps = { env: StackEnv; layout: DeckLayout };

/**
 * Native stack (design.md 3.5): the top card and three behind it, plus any card still leaving, the top card
 * drawn last. Web: `today-stack.tsx`.
 */
export const TodayStack = ({ env, layout }: TodayStackProps) => {
  const stack = useTodayStack(env);
  const { turn } = stack;
  return (
    <View style={{ position: 'absolute', top: 0, bottom: 0, start: 0, end: 0 }}>
      {stack.cards
        .slice()
        .reverse()
        .map((s) => (
          <TodayCard
            key={s.key}
            client={s.client}
            layout={layout}
            env={{
              depth: s.depth,
              gone: s.gone,
              deal: s.deal,
              leave: s.leave,
              top: s.depth === 0 && s.leave === null,
              flying: env.moment?.phase === 'fly' && env.moment.id === s.client.id,
              stamped: env.moment?.id === s.client.id,
              ring: env.ring,
              windowHeight: stack.windowHeight,
              reduced: env.reduced,
              busy: env.busy,
              drag: env.drag,
              turn: turn.card,
              canSkip: env.queue.length > 1,
              onLeft: () => stack.drop(s.key),
              onStart: turn.land,
              onRelease: stack.onRelease,
              onPeek: env.jump,
              onTurn: () => turn.turn(1),
            }}
          />
        ))}
    </View>
  );
};
