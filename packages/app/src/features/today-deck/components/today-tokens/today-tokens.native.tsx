import { ScrollView, View } from 'react-native';
import Animated from 'react-native-reanimated';
import {
  GdAvatarToken,
  GdMoreToken,
  gdVisibleTokens,
  GLASS_DECK_COLORS,
  GLASS_TINTS,
  type GlassDeckMode,
  type GlassLook,
} from '@gymos/ui';
import { GdPressable } from '../../../../glass-deck/gd-pressable/gd-pressable';
import { moreName, tokenName } from '../../today-deck-copy';
import type { DeckClient } from '../../today-deck-data';
import { MORE_KEY } from '../../today-token-moves';
import { useTodayTokens } from '../../use-today-tokens.native';
import { ringBox, TOKEN_ROW } from '../../use-token-row';

export type TodayTokensProps = {
  /** The filter's clients in queue order, done ones included; null while loading. */
  clients: readonly DeckClient[] | null;
  done: ReadonlySet<string>;
  current: string | null;
  pop: { id: string; n: number } | null;
  /** Waiting tokens while loading (O225). */
  waiting: number;
  look: GlassLook;
  mode: GlassDeckMode;
  reduced: boolean;
  /** A new entrance: the tokens rise in (5.1). */
  entrance: number;
  /** The day is cleared: done tokens go quiet so the ring is the one loud thing. */
  quiet: boolean;
  onJump: (id: string) => void;
  openClients: () => void;
};

const ROW = {
  flexDirection: 'row',
  gap: TOKEN_ROW.gap,
  paddingVertical: TOKEN_ROW.padY,
  paddingHorizontal: TOKEN_ROW.padX,
} as const;

/**
 * Native token row (design.md 3.4): the next six clients, then "+N". A token brings its client to the top;
 * "+N" opens Clients. The current client sits in a lens ring under its token. Web: `today-tokens.tsx`.
 */
export const TodayTokens = (p: TodayTokensProps) => {
  const { clients, look } = p;
  const { shown, more } =
    clients === null
      ? { shown: [], more: 0 }
      : gdVisibleTokens(
          clients.map((c) => ({ id: c.id, done: p.done.has(c.id), current: c.id === p.current })),
        );
  const index = shown.findIndex((t) => t.current);
  const order = clients === null ? [] : [...clients.map((c) => c.id), MORE_KEY];
  const visible = shown.map(({ id }) => id);
  if (more > 0) visible.push(MORE_KEY);
  const t = useTodayTokens(index, p.entrance, order, visible, p.reduced);
  if (clients === null)
    return (
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={ROW}>
        {Array.from({ length: Math.min(p.waiting, 6) }, (_, i) => (
          <GdAvatarToken key={i} name="Waiting" size="phone" state="loading" look={look} />
        ))}
      </View>
    );
  const byId = new Map(clients.map((c) => [c.id, c]));
  const ring = ringBox(0);
  return (
    <ScrollView
      ref={t.row.scroll}
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={ROW}
      onLayout={(e) => t.row.onLayout(e.nativeEvent.layout.width)}
      accessibilityLabel="Today's clients, in order"
    >
      <Animated.View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[
          {
            position: 'absolute',
            // shortcut: the slide is a left-to-right translateX; mirror it when Today ships right to left.
            start: 0,
            top: ring.top,
            width: ring.size,
            height: ring.size,
            borderRadius: ring.size / 2,
            backgroundColor: GLASS_TINTS[p.mode].g1,
            boxShadow: `inset 0 0 0 2px ${GLASS_DECK_COLORS[p.mode].lens}`,
          },
          t.ringStyle,
        ]}
      />
      {shown.map((s) => {
        const c = byId.get(s.id);
        if (c === undefined) throw new Error(`TodayTokens: unknown client ${s.id}`);
        return (
          <Animated.View key={s.id} {...t.motion(s.id)}>
            <GdPressable
              accessibilityLabel={tokenName(c, s.done)}
              accessibilityState={{ selected: s.current, disabled: s.done }}
              onPress={() => p.onJump(s.id)}
              disabled={s.done}
            >
              <GdAvatarToken
                name={c.name}
                size="phone"
                state={s.done ? 'done' : 'todo'}
                {...(c.kind === 'flag' || c.kind === 'draft' ? { badge: c.kind } : {})}
                pop={p.pop?.id === s.id ? p.pop.n : 0}
                quiet={p.quiet}
                look={look}
              />
            </GdPressable>
          </Animated.View>
        );
      })}
      {more > 0 ? (
        <Animated.View {...t.motion(MORE_KEY)}>
          <GdPressable accessibilityLabel={moreName(more)} onPress={p.openClients}>
            <GdMoreToken more={more} look={look} />
          </GdPressable>
        </Animated.View>
      ) : null}
    </ScrollView>
  );
};
