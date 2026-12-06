'use client';

import { ScrollView, View } from 'react-native';
import { GdAvatarToken, GdMoreToken, gdVisibleTokens, type GlassLook } from '@gymos/ui';
import { GdPressable } from '../../glass-deck/gd-pressable';
import { moreName, tokenName } from './today-deck-copy';
import type { DeckClient } from './today-deck-data';

export type TodayTokensProps = {
  /** The filter's clients in queue order, done ones included; null while loading. */
  clients: readonly DeckClient[] | null;
  done: ReadonlySet<string>;
  current: string | null;
  pop: { id: string; n: number } | null;
  /** Waiting tokens while loading (O225). */
  waiting: number;
  look: GlassLook;
  onJump: (id: string) => void;
  openClients: () => void;
};

const ROW = { flexDirection: 'row', gap: 12, paddingVertical: 12, paddingHorizontal: 16 } as const;

/**
 * Phone: the next six clients as tokens, then "+N" (design.md 3.3, O181). A token brings its client to the
 * top; "+N" opens Clients. While loading the row holds waiting tokens.
 */
export const TodayTokens = ({
  clients,
  done,
  current,
  pop,
  waiting,
  look,
  onJump,
  openClients,
}: TodayTokensProps) => {
  if (clients === null)
    return (
      <View aria-hidden style={ROW}>
        {Array.from({ length: Math.min(waiting, 6) }, (_, i) => (
          <GdAvatarToken key={i} name="Waiting" size="phone" state="loading" look={look} />
        ))}
      </View>
    );
  const { shown, more } = gdVisibleTokens(
    clients.map((c) => ({ id: c.id, done: done.has(c.id), current: c.id === current })),
  );
  const byId = new Map(clients.map((c) => [c.id, c]));
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={ROW}>
      {shown.map((t) => {
        const c = byId.get(t.id);
        if (c === undefined) throw new Error(`TodayTokens: unknown client ${t.id}`);
        return (
          <GdPressable
            key={t.id}
            accessibilityLabel={tokenName(c, t.done)}
            {...(t.current ? { 'aria-current': 'page' as const } : {})}
            onPress={() => onJump(t.id)}
            disabled={t.done}
          >
            <GdAvatarToken
              name={c.name}
              size="phone"
              state={t.done ? 'done' : 'todo'}
              {...(c.kind === 'flag' || c.kind === 'draft' ? { badge: c.kind } : {})}
              pop={pop?.id === t.id ? pop.n : 0}
              look={look}
            />
          </GdPressable>
        );
      })}
      {more > 0 ? (
        <GdPressable accessibilityLabel={moreName(more)} onPress={openClients}>
          <GdMoreToken more={more} look={look} />
        </GdPressable>
      ) : null}
    </ScrollView>
  );
};
