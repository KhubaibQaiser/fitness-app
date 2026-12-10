'use client';

import { useEffect, useState } from 'react';
import { useWindowDimensions } from 'react-native';
import { GD_COMPACT_MIN_PX } from '@gymos/ui';
import { clientsDeckRoute } from './clients-deck-route';

/**
 * Where the roster is drawn (client page design.md 3.2, O207 item 8): on `/clients`, and from 1024 also beside
 * an open client's page, as one mounted list. `openId` is the open client, or null on `/clients`; `deck` is false
 * on the other client routes (`/clients/new`, the editors), which keep the whole viewport. Under 1024, and until
 * the first client frame knows the width, an open page is drawn alone.
 */
export const useClientsDeck = (pathname: string) => {
  const { width } = useWindowDimensions();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const { deck, openId } = clientsDeckRoute(pathname);
  return { deck, openId, roster: openId === null || (mounted && width >= GD_COMPACT_MIN_PX) };
};
