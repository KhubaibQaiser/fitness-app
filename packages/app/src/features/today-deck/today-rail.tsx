'use client';

import { View } from 'react-native';
import { GD_LIST, GdFocusLens, GdListTray, GdWaitingRow, type GlassLook } from '@gymos/ui';
import { GdListScroller } from '../../glass-deck/gd-list-scroller';
import type { DeckClient } from './today-deck-data';
import { TodayRailRow } from './today-rail-row';
import { useTodayRail } from './use-today-rail';

export type TodayRailProps = {
  clients: readonly DeckClient[] | null;
  done: ReadonlySet<string>;
  current: string | null;
  waiting: number;
  viewportHeight: number;
  look: GlassLook;
  /** A row box's ref: the rows rise in and slide on a filter change, as the phone's tokens (5.1). */
  register: (id: string) => (node: unknown) => void;
  /** The day is cleared: done rows go quiet so the ring is the one loud thing (today.html `.cleared`). */
  quiet: boolean;
  onJump: (id: string) => void;
};

/**
 * Desktop: the queue as the shared list (design.md 3.3, shared 9.16), the focus lens under the client who
 * is up. The tray scrolls in the shared list scroller, as Clients' (no chaining to the page, no bar), and draws only the rows in view (4.4, O227); its height still comes from the
 * count, so the scroll bar is true. While loading the tray holds waiting rows (O225).
 */
export const TodayRail = ({
  clients,
  done,
  current,
  waiting,
  viewportHeight,
  look,
  register,
  quiet,
  onJump,
}: TodayRailProps) => {
  const count = clients === null ? waiting : clients.length;
  const lens = clients === null ? null : clients.findIndex((c) => c.id === current);
  const rail = useTodayRail(clients === null ? 0 : count, lens, viewportHeight, onJump);
  return (
    <View
      aria-label="Today's clients, in order"
      role="navigation"
      style={{ marginTop: 12, flex: 1, minHeight: 0 }}
    >
      <GdListScroller
        scroller={rail.scroller}
        style={{ flex: 1, borderRadius: GD_LIST.tray.radius }}
      >
        <GdListTray count={count} layout="desktop" look={look}>
          <GdFocusLens
            index={lens === -1 ? null : lens}
            layout="desktop"
            viewportHeight={viewportHeight}
          />
          {clients === null ? (
            Array.from({ length: waiting }, (_, i) => <GdWaitingRow key={i} layout="desktop" />)
          ) : (
            // Over the whole tray, padding included: each row places itself as the lens does.
            <View role="list" style={{ position: 'absolute', top: 0, bottom: 0, start: 0, end: 0 }}>
              {rail.drawn.map((i) => {
                const c = clients[i];
                if (c === undefined) throw new Error(`TodayRail: no client at row ${i}`);
                return (
                  <TodayRailRow
                    key={c.id}
                    client={c}
                    index={i}
                    count={count}
                    isDone={done.has(c.id)}
                    current={c.id === current}
                    quiet={quiet}
                    look={look}
                    register={register}
                    onJump={rail.jump}
                    onFocusRow={rail.onFocusRow}
                  />
                );
              })}
            </View>
          )}
        </GdListTray>
      </GdListScroller>
    </View>
  );
};
