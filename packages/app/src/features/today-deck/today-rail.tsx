'use client';

import { View } from 'react-native';
import { GdFocusLens, GdListRow, GdListTray, GdWaitingRow, type GlassLook } from '@gymos/ui';
import { KIND_COPY, tokenName } from './today-deck-copy';
import type { DeckClient } from './today-deck-data';

export type TodayRailProps = {
  clients: readonly DeckClient[] | null;
  done: ReadonlySet<string>;
  current: string | null;
  waiting: number;
  viewportHeight: number;
  look: GlassLook;
  onJump: (id: string) => void;
};

/**
 * Desktop: the queue as the shared list (design.md 3.3, shared 9.16), the focus lens under the client who
 * is up. While loading the tray holds waiting rows (O225).
 */
export const TodayRail = ({
  clients,
  done,
  current,
  waiting,
  viewportHeight,
  look,
  onJump,
}: TodayRailProps) => {
  const count = clients === null ? waiting : clients.length;
  const lens = clients === null ? null : clients.findIndex((c) => c.id === current);
  return (
    <View
      aria-label="Today's clients, in order"
      role="navigation"
      style={{ marginTop: 12, position: 'relative' }}
    >
      <GdListTray count={count} layout="desktop" look={look}>
        <GdFocusLens
          index={lens === -1 ? null : lens}
          layout="desktop"
          viewportHeight={viewportHeight}
        />
        {clients === null
          ? Array.from({ length: waiting }, (_, i) => <GdWaitingRow key={i} layout="desktop" />)
          : clients.map((c) => {
              const isDone = done.has(c.id);
              return (
                <GdListRow
                  key={c.id}
                  name={c.name}
                  statusKind={isDone ? 'ok' : KIND_COPY[c.kind].row}
                  statusText={isDone ? 'Done' : KIND_COPY[c.kind].strip}
                  {...(isDone || c.days === null ? {} : { figure: `${c.days} d` })}
                  layout="desktop"
                  selected={c.id === current}
                  onLens={c.id === current}
                  done={isDone}
                  look={look}
                  accessibilityLabel={tokenName(c, isDone)}
                  onPress={() => onJump(c.id)}
                />
              );
            })}
      </GdListTray>
    </View>
  );
};
