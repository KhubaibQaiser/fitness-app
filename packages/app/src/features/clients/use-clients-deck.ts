'use client';

import { useState } from 'react';
import { useWindowDimensions } from 'react-native';
import { GD_COMPACT_MIN_PX } from '@gymos/ui';
import { clientsDeckHold, clientsDeckRoute, type ClientsDeckShown } from './clients-deck-route';
import { clientsClosingNow } from './clients-switch';

/**
 * Where the roster and the client's page are drawn (client page design.md 3.2, O207 item 8): the roster on
 * `/clients` and under or beside an open page at every width, as one mounted list; the page in one place in the
 * tree. `deck` is false on the other client routes (`/clients/new`, the editors), which keep the whole viewport.
 * Phone (owner, 2026-12-11): a page the browser's Back took stays drawn until it has shrunk back into its row.
 */
export const useClientsDeck = (pathname: string) => {
  const phone = useWindowDimensions().width < GD_COMPACT_MIN_PX;
  const { deck, openId, section, form } = clientsDeckRoute(pathname);
  const [direct, setDirect] = useState(form !== null);
  if (direct && form === null) setDirect(false);
  const [last, setLast] = useState<ClientsDeckShown | null>(
    openId === null ? null : { id: openId, section },
  );
  const now: ClientsDeckShown | null =
    openId === null
      ? null
      : { id: openId, section: form !== null && last?.id === openId ? last.section : section };
  const [held, setHeld] = useState<ClientsDeckShown | null>(null);
  // Adjusted while rendering, so the frame the address leaves in already draws the held page.
  if (now?.id !== last?.id || now?.section !== last?.section) {
    setLast(now);
    setHeld(clientsDeckHold(last, openId, { phone, closing: clientsClosingNow() }));
  }
  return {
    deck,
    openId,
    form,
    direct,
    shown: now ?? held,
    /** The held page has shrunk into its row: it goes. */
    onGone: () => setHeld(null),
  };
};
