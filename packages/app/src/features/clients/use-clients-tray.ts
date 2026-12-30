'use client';

import { useState } from 'react';
import { clientsFailedAt } from './clients-pages';
import { useClientsRowMotion } from './use-clients-row-motion';
import type { ClientsScreenModel } from './use-clients-screen';

/**
 * The rows the tray draws: each place in the window with its client (or none while its page is away), whether
 * it arrives over a waiting row, and the motion's handles.
 */
export const useClientsTray = (m: ClientsScreenModel) => {
  // Places drawn as waiting rows in this result set: the client that lands there fades in (shared 9.16).
  const [waited, setWaited] = useState<{ key: string | null; at: ReadonlySet<number> }>({
    key: null,
    at: new Set(),
  });
  const sameList = waited.key === m.listKey;
  const newlyWaiting = new Set<number>();
  const places = [];
  for (let index = m.win.start; index < m.win.end; index += 1) {
    const row = m.rowAt(index);
    const hadWaited = sameList && waited.at.has(index);
    const arrive = row !== null && hadWaited;
    if (row === null && !hadWaited) newlyWaiting.add(index);
    places.push({ index, row, arrive, ...clientsFailedAt(index, m.roster.failedPages) });
  }
  if (!sameList || newlyWaiting.size > 0) {
    setWaited({
      key: m.listKey,
      at: sameList ? new Set([...waited.at, ...newlyWaiting]) : newlyWaiting,
    });
  }
  const drawn = places.flatMap((p) => (p.row === null ? [] : [{ id: p.row.id, index: p.index }]));
  const motion = useClientsRowMotion(m.listKey, drawn, m.roster.count, m.layout.list, m.reduced);
  return { places, ...motion };
};
