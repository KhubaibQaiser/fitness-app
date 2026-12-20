import { useCallback, useLayoutEffect, useRef } from 'react';
import type { EntryExitAnimationFunction } from 'react-native-reanimated';
import type { RosterRow } from '@gymos/contracts';
import { usePathname } from '@gymos/platform';
import { gdRowHeight } from '@gymos/ui';
import { CLIENTS_MOTION } from './clients-motion';
import { clientsNativePhase, type ClientsNativePhase } from './clients-native-motion';
import {
  CLIENTS_ROW_SLIDE,
  clientsEndEnter,
  clientsRowArrive,
  clientsRowLeave,
} from './clients-native-row-motion.native';
import type { ClientsScreenModel } from './use-clients-screen';

/**
 * The native roster's row motion (design.md 7.1, 7.4), as the web's `useClientsTray` and `useClientsRowMotion`
 * decide it: who enters or arrives when an answer lands (`clientsNativePhase`), which place's client lands over a
 * waiting row (shared 9.16), one animation object per row so a row's `memo` holds, and the end line's entrance.
 */
export const useClientsNativeMotion = (m: ClientsScreenModel) => {
  const h = gdRowHeight(m.layout.list);
  const drawn: string[] = [];
  for (let index = m.win.start; index < m.win.end; index += 1) {
    const row = m.rowAt(index);
    if (row !== null) drawn.push(row.id);
  }
  const first: string[] = [];
  for (let index = 0; index < Math.min(CLIENTS_MOTION.enter.rows, m.roster.count); index += 1) {
    const row = m.rowAt(index);
    if (row !== null) first.push(row.id);
  }
  // Who was drawn in the last render: a new answer's arrivals are the rows not among them.
  const before = useRef<ReadonlySet<string>>(new Set());
  const phase = useRef<ClientsNativePhase>({ key: null, kind: 'none', ids: new Set() });
  const cache = useRef(new Map<string, EntryExitAnimationFunction>());
  // The tab comes into view from another tab (the hub and intake are inside it): the entrance plays again.
  const pathname = usePathname();
  if (pathname === null) throw new Error('useClientsNativeMotion: no PathnameProvider');
  const inTab = pathname === '/clients' || pathname.startsWith('/clients/');
  const wasInTab = useRef(false);
  const replay = inTab && !wasInTab.current;
  // Counts the entrances, so one plays again on rows already drawn.
  const entrance = useRef(0);
  const next = clientsNativePhase(phase.current, m.listKey, {
    first,
    before: before.current,
    now: drawn,
    reduced: m.reduced,
    replay,
  });
  if (next !== phase.current) cache.current = new Map();
  if (next !== phase.current && next.kind === 'enter') entrance.current += 1;
  phase.current = next;
  useLayoutEffect(() => {
    before.current = new Set(drawn);
    wasInTab.current = inTab;
  });
  // Places drawn as waiting rows in this result set: the client that lands there fades in (shared 9.16).
  const waited = useRef<{ key: string | null; at: Set<number> }>({ key: null, at: new Set() });
  if (waited.current.key !== m.listKey) waited.current = { key: m.listKey, at: new Set() };

  const once = (key: string, make: () => EntryExitAnimationFunction) => {
    const known = cache.current.get(key);
    if (known !== undefined) return known;
    const made = make();
    cache.current.set(key, made);
    return made;
  };
  const motionOf = (index: number, row: RosterRow | null) => {
    if (row === null) {
      waited.current.at.add(index);
      return { entering: undefined, exiting: undefined, arrive: false, enterIndex: null };
    }
    const { kind, ids } = phase.current;
    const plays = ids.has(row.id);
    return {
      // The first entrance plays on the row as drawn (`useClientsNativeRow`); a re-flow's arrival is a mount.
      enterIndex: plays && kind === 'enter' ? index : null,
      entering:
        plays && kind === 'reflow'
          ? once(`arrive:${row.id}`, () => clientsRowArrive(index, h, m.reduced))
          : undefined,
      // Reduced motion: no exit (shared 10.9).
      exiting: m.reduced ? undefined : once(`leave:${index}`, () => clientsRowLeave(index, h)),
      arrive: waited.current.at.has(index),
    };
  };
  // A row has played its motion once it has mounted; a later mount (a scroll back to it) plays none.
  const onShown = useCallback((id: string) => {
    phase.current.ids.delete(id);
  }, []);
  return {
    motionOf,
    onShown,
    slide: m.reduced ? undefined : CLIENTS_ROW_SLIDE,
    entrance: entrance.current,
    endKey: `${m.listKey ?? 'none'}:${entrance.current}`,
    endEntering: clientsEndEnter(phase.current.kind === 'enter', m.roster.count, m.reduced),
  };
};
