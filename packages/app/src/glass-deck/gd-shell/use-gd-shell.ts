'use client';

import { useState } from 'react';
import { useGdSidebar } from '../use-gd-sidebar';
import { gdShellSeat, type GdShellSeat } from './gd-shell-seat';

/**
 * Where the navigation sits in the reading order (9.33): first from 1024 (the sidebar, then the content),
 * last under it (the dock), and whether it plays its entrance (`gdShellSeat`). `ready` is false until the
 * shell knows the window (the server does not); nothing is seated before that.
 */
export const useGdShell = (ready: boolean) => {
  const sidebar = useGdSidebar();
  const [seat, setSeat] = useState<GdShellSeat | null>(null);
  const next = ready && seat?.sidebar !== sidebar ? gdShellSeat(seat, sidebar) : seat;
  if (next !== seat) setSeat(next);
  return { sidebar, enters: next?.enters ?? false };
};
