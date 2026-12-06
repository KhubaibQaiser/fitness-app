'use client';

import { ScrollView, View } from 'react-native';
import {
  GdAvatarToken,
  GdMoreToken,
  gdVisibleTokens,
  GLASS_DECK_COLORS,
  GLASS_TINTS,
  type GlassDeckMode,
  type GlassLook,
} from '@gymos/ui';
import { GdPressable } from '../../glass-deck/gd-pressable';
import { moreName, tokenName } from './today-deck-copy';
import type { DeckClient } from './today-deck-data';
import { tr } from './today-motion-style';
import { MORE_KEY } from './today-token-moves';
import { ringBox, TOKEN_ROW, useTokenRow } from './use-token-row';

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
  /** A token box's ref for the rise and filter motion (`useTokenMotion`, 5.1). */
  register: (id: string) => (node: unknown) => void;
  /** The day is cleared: done tokens go quiet so the ring is the one loud thing (today.html `.cleared`). */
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
 * Phone: the next six clients as tokens, then "+N" (design.md 3.3, O181). A token brings its client to the
 * top; "+N" opens Clients. The current client sits in a lens ring under its token. While loading the row
 * holds waiting tokens and no ring.
 */
export const TodayTokens = ({
  clients,
  done,
  current,
  pop,
  waiting,
  look,
  mode,
  reduced,
  register,
  quiet,
  onJump,
  openClients,
}: TodayTokensProps) => {
  const { shown, more } =
    clients === null
      ? { shown: [], more: 0 }
      : gdVisibleTokens(
          clients.map((c) => ({ id: c.id, done: done.has(c.id), current: c.id === current })),
        );
  const index = shown.findIndex((t) => t.current);
  const row = useTokenRow(index, reduced);
  if (clients === null)
    return (
      <View aria-hidden style={ROW}>
        {Array.from({ length: Math.min(waiting, 6) }, (_, i) => (
          <GdAvatarToken key={i} name="Waiting" size="phone" state="loading" look={look} />
        ))}
      </View>
    );
  const byId = new Map(clients.map((c) => [c.id, c]));
  const ring = ringBox(Math.max(0, index));
  return (
    <ScrollView
      ref={row.scroll}
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={ROW}
      onLayout={(e) => row.onLayout(e.nativeEvent.layout.width)}
    >
      <View
        aria-hidden
        pointerEvents="none"
        style={{
          position: 'absolute',
          // shortcut: the slide is a left-to-right translateX; mirror it when Today ships right to left.
          start: 0,
          top: ring.top,
          width: ring.size,
          height: ring.size,
          borderRadius: ring.size / 2,
          backgroundColor: GLASS_TINTS[mode].g1,
          boxShadow: `inset 0 0 0 2px ${GLASS_DECK_COLORS[mode].lens}`,
          transform: [{ translateX: ring.x }],
          opacity: index < 0 ? 0 : 1,
          zIndex: 0,
          ...(row.settled ? tr('cursor', reduced) : {}),
        }}
      />
      {shown.map((t) => {
        const c = byId.get(t.id);
        if (c === undefined) throw new Error(`TodayTokens: unknown client ${t.id}`);
        return (
          <View key={t.id} ref={register(t.id)} style={{ zIndex: 1 }}>
            <GdPressable
              accessibilityLabel={tokenName(c, t.done)}
              {...(t.current ? { 'aria-current': 'true' as const } : {})}
              onPress={() => onJump(t.id)}
              disabled={t.done}
            >
              <GdAvatarToken
                name={c.name}
                size="phone"
                state={t.done ? 'done' : 'todo'}
                {...(c.kind === 'flag' || c.kind === 'draft' ? { badge: c.kind } : {})}
                pop={pop?.id === t.id ? pop.n : 0}
                quiet={quiet}
                look={look}
              />
            </GdPressable>
          </View>
        );
      })}
      {more > 0 ? (
        <View ref={register(MORE_KEY)} style={{ zIndex: 1 }}>
          <GdPressable accessibilityLabel={moreName(more)} onPress={openClients}>
            <GdMoreToken more={more} look={look} />
          </GdPressable>
        </View>
      ) : null}
    </ScrollView>
  );
};
