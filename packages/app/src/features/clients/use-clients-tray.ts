'use client';

import { useRef } from 'react';
import { CLIENTS_PAGE_ROWS } from './clients-pages';
import { useClientsRowMotion } from './use-clients-row-motion';
import type { ClientsScreenModel } from './use-clients-screen';

/**
 * The rows the tray draws: each place in the window with its client (or none while its page is away), whether
 * it arrives over a waiting row, and the motion's handles.
 */
export const useClientsTray = (m: ClientsScreenModel) => {
  // Places drawn as waiting rows in this result set: the client that lands there fades in (shared 9.16).
  const waited = useRef<{ key: string | null; at: Set<number> }>({ key: null, at: new Set() });
  if (waited.current.key !== m.listKey) waited.current = { key: m.listKey, at: new Set() };
  const places = [];
  for (let index = m.win.start; index < m.win.end; index += 1) {
    const row = m.rowAt(index);
    const page = Math.floor(index / CLIENTS_PAGE_ROWS);
    const arrive = row !== null && waited.current.at.has(index);
    if (row === null) waited.current.at.add(index);
    places.push({
      index,
      row,
      arrive,
      retry:
        row === null && index % CLIENTS_PAGE_ROWS === 0
          ? (m.roster.failedPages.get(page) ?? null)
          : null,
    });
  }
  const drawn = places.flatMap((p) => (p.row === null ? [] : [{ id: p.row.id, index: p.index }]));
  const motion = useClientsRowMotion(m.listKey, drawn, m.roster.count, m.layout.list, m.reduced);
  return { places, ...motion };
};
