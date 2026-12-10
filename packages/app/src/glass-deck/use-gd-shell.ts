'use client';

import { useEffect, useRef } from 'react';
import { gdShellSeat, type GdShellSeat } from './gd-shell-seat';
import { useGdSidebar } from './use-gd-sidebar';

// How many screens are showing the navigation now. A screen that renders while another still shows it is
// taking over from it (a switch between two Glass Deck screens), so its navigation does not enter again.
// ponytail: each screen still mounts its own navigation, so on such a switch the thumb jumps to the new
// item instead of sliding (9.1). Mount one navigation in the full-viewport frame, above the screens, when
// every screen is Glass Deck; that also touches the sign-in hand-off's count of dock entrances.
let live = 0;

/**
 * Where the navigation sits in the reading order (9.33): first from 1024 (the sidebar, then the content),
 * last under it (the dock), and whether it plays its entrance (`gdShellSeat`). `ready` is false until the
 * screen knows the window (the server does not); nothing is seated before that.
 */
export const useGdShell = (entranceKey: number, ready: boolean) => {
  const sidebar = useGdSidebar();
  // Read on the screen's first render, before it knows the window: the screen it replaces is still mounted then.
  const another = useRef(live > 0);
  const seat = useRef<GdShellSeat | null>(null);
  if (ready)
    seat.current = gdShellSeat(seat.current, {
      key: entranceKey,
      sidebar,
      another: another.current,
    });
  useEffect(() => {
    live += 1;
    return () => {
      live -= 1;
    };
  }, []);
  return { sidebar, enters: seat.current?.enters ?? false };
};
