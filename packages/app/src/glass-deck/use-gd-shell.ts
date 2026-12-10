'use client';

import { useRef } from 'react';
import { useGdSidebar } from './use-gd-sidebar';

/**
 * Where the navigation sits in the reading order (9.33): first from 1024 (the sidebar, then the content),
 * last under it (the dock). Crossing 1024 re-seats the one navigation, and a re-seated one plays no
 * entrance; a new `entranceKey` (the screen entering again) lets it enter again.
 */
export const useGdShell = (entranceKey: number) => {
  const sidebar = useGdSidebar();
  const seat = useRef({ key: entranceKey, sidebar, crossed: false });
  if (seat.current.key !== entranceKey)
    seat.current = { key: entranceKey, sidebar, crossed: false };
  if (seat.current.sidebar !== sidebar) seat.current = { ...seat.current, sidebar, crossed: true };
  return { sidebar, enters: !seat.current.crossed };
};
