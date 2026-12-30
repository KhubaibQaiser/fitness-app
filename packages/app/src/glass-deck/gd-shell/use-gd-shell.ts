'use client';

import { useRef } from 'react';
import { useGdSidebar } from '../use-gd-sidebar';
import { gdShellSeat, type GdShellSeat } from './gd-shell-seat';

/**
 * Where the navigation sits in the reading order (9.33): first from 1024 (the sidebar, then the content),
 * last under it (the dock), and whether it plays its entrance (`gdShellSeat`). `ready` is false until the
 * shell knows the window (the server does not); nothing is seated before that.
 */
export const useGdShell = (ready: boolean) => {
  const sidebar = useGdSidebar();
  const seat = useRef<GdShellSeat | null>(null);
  if (ready) seat.current = gdShellSeat(seat.current, sidebar);
  return { sidebar, enters: seat.current?.enters ?? false };
};
