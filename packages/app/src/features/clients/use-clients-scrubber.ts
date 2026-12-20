'use client';

import { useRef, useSyncExternalStore } from 'react';
import { gdRowHeight, gdScrubEnabled, gdScrubRow } from '@gymos/ui';
import type { GdScrubberProps } from '../../glass-deck/gd-scrubber-types';
import { clientsRowView, clientsScrubWord } from './clients-copy';
import { clientsListTop, clientsScrubStrip } from './clients-layout';
import type { ClientsScreenModel } from './use-clients-screen';

/**
 * The scrubber's props from the list's scroll state (design.md 5.10). It alone follows every scroll frame. A
 * drag scrolls the list on every move; the pages under it are read once the drag rests (`useClientsRoster`),
 * and the bubble keeps its last word over rows that have not arrived.
 */
export const useClientsScrubber = (
  m: Pick<ClientsScreenModel, 'store' | 'layout' | 'rowAt' | 'sort' | 'today' | 'scrollTo'> & {
    roster: Pick<ClientsScreenModel['roster'], 'count'>;
  },
): GdScrubberProps => {
  const scroll = useSyncExternalStore(m.store.subscribe, m.store.get, m.store.get);
  const word = useRef('');
  const layout = m.layout.list;
  const h = gdRowHeight(layout);
  const count = m.roster.count;
  const strip = clientsScrubStrip(m.layout);
  return {
    layout,
    columnHeight: m.layout.height,
    safeBottom: m.layout.list === 'phone' ? m.layout.padBottom - 96 : 0,
    // Desktop: the strip runs along the tray's own box.
    ...(strip === null ? {} : { strip }),
    enabled: count > 0 && scroll.client > 0 && gdScrubEnabled(count, h, scroll.client),
    scrollTop: scroll.top,
    scrollHeight: scroll.height,
    clientHeight: scroll.client,
    wordAt: (top) => {
      const row = m.rowAt(gdScrubRow(top, clientsListTop(m.layout), h, count));
      if (row !== null)
        word.current = clientsScrubWord(m.sort, clientsRowView(row, m.today).kind, row.name);
      return word.current;
    },
    onScrollTo: m.scrollTo,
  };
};
