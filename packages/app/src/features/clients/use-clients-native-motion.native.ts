import { useCallback, useEffect, useState } from 'react';
import type { RosterRow } from '@gymos/contracts';
import { CLIENTS_MOTION } from './clients-motion';
import { clientsNativePhase, type ClientsNativePhase } from './clients-native-motion';
import { CLIENTS_ROW_SLIDE, clientsEndEnter } from './clients-native-row-motion.native';
import type { ClientsScreenModel } from './use-clients-screen';

const NONE: ClientsNativePhase = { key: null, kind: 'none', ids: new Set() };

const sameSet = <T>(a: ReadonlySet<T>, b: readonly T[]): boolean =>
  a.size === b.length && b.every((x) => a.has(x));

/**
 * The native roster's row motion (design.md 7.1, 7.4), as the web's `useClientsTray` and `useClientsRowMotion`
 * decide it: who enters or arrives when an answer lands or the tab comes back (`clientsNativePhase`), who has
 * played already, which place's client lands over a waiting row (shared 9.16), and the end line's entrance. All
 * of it is state: the phase follows a new answer or a tab focus in render, as React's "adjusting state when a
 * prop changes" does (https://react.dev/learn/you-might-not-need-an-effect#adjusting-some-state-when-a-prop-changes);
 * what was drawn and what has played are recorded after the commit. Each row builds its own animations.
 */
export const useClientsNativeMotion = (m: ClientsScreenModel, shown: number) => {
  const drawn: string[] = [];
  const waiting: number[] = [];
  for (let index = m.win.start; index < m.win.end; index += 1) {
    const row = m.rowAt(index);
    if (row === null) waiting.push(index);
    else drawn.push(row.id);
  }
  const first: string[] = [];
  for (let index = 0; index < Math.min(CLIENTS_MOTION.enter.rows, m.roster.count); index += 1) {
    const row = m.rowAt(index);
    if (row !== null) first.push(row.id);
  }
  // Who was drawn at the last commit: a new answer's arrivals are the rows not among them.
  const [drawnBefore, setDrawnBefore] = useState<ReadonlySet<string>>(new Set());
  const [played, setPlayed] = useState<ReadonlySet<string>>(new Set());
  const [s, setS] = useState({ phase: NONE, listKey: m.listKey, shown, entrance: 0 });
  if (m.listKey !== s.listKey || shown !== s.shown) {
    const next = clientsNativePhase(s.phase, m.listKey, {
      first,
      before: drawnBefore,
      now: drawn,
      reduced: m.reduced,
      // The tab came into view again (`shown` counts its focus events): the entrance plays again.
      replay: shown !== s.shown,
    });
    const fresh = next !== s.phase;
    setS({
      phase: next,
      listKey: m.listKey,
      shown,
      entrance: s.entrance + (fresh && next.kind === 'enter' ? 1 : 0),
    });
    if (fresh) setPlayed(new Set());
  }
  // Places drawn as waiting rows in this result set: the client that lands there fades in.
  const [waited, setWaited] = useState<{ key: string | null; at: ReadonlySet<number> }>({
    key: m.listKey,
    at: new Set(),
  });
  if (waited.key !== m.listKey) setWaited({ key: m.listKey, at: new Set() });
  useEffect(() => {
    if (!sameSet(drawnBefore, drawn)) setDrawnBefore(new Set(drawn));
    if (waiting.some((index) => !waited.at.has(index)))
      setWaited((w) => ({ key: w.key, at: new Set([...w.at, ...waiting]) }));
  });

  const motionOf = (index: number, row: RosterRow | null) => {
    if (row === null)
      return { enterIndex: null, arriveIndex: null, leaveIndex: null, arrive: false };
    const plays = s.phase.ids.has(row.id) && !played.has(row.id);
    return {
      // The first entrance plays on the row as drawn; a re-flow's arrival is a mount (`useClientsNativeRow`).
      enterIndex: plays && s.phase.kind === 'enter' ? index : null,
      arriveIndex: plays && s.phase.kind === 'reflow' ? index : null,
      // Reduced motion: no exit (shared 10.9).
      leaveIndex: m.reduced ? null : index,
      arrive: waited.at.has(index),
    };
  };
  // A row has played its motion once it has mounted; a later mount (a scroll back to it) plays none.
  const onShown = useCallback((id: string) => {
    setPlayed((p) => (p.has(id) ? p : new Set([...p, id])));
  }, []);
  return {
    motionOf,
    onShown,
    slide: m.reduced ? undefined : CLIENTS_ROW_SLIDE,
    entrance: s.entrance,
    endKey: `${m.listKey ?? 'none'}:${s.entrance}`,
    endEntering: clientsEndEnter(s.phase.kind === 'enter', m.roster.count, m.reduced),
  };
};
