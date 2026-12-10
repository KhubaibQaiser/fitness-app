'use client';

import type { ReactNode } from 'react';
import { GdDock, type GdDockProps } from './gd-dock';
import { useGdShell } from './use-gd-shell';

export type GdShellProps = Pick<GdDockProps, 'active' | 'onNavigate'> & {
  /** False until the shell knows the window (its first client frame): no navigation is drawn before that. */
  ready: boolean;
  children: ReactNode;
};

/**
 * The app shell's one navigation around the screens (shared 9.3, 9.33), seated for the keyboard: the sidebar
 * before the content from 1024, the dock after it under 1024. It is mounted once, above the routes, so its
 * thumb slides from item to item and it enters once.
 */
export const GdShell = ({ active, onNavigate, ready, children }: GdShellProps) => {
  const { sidebar, enters } = useGdShell(ready);
  // The content keeps its slot, so a crossing of 1024 never moves it in the document (its scroll stays).
  const dock = ready ? <GdDock active={active} onNavigate={onNavigate} enters={enters} /> : null;
  return (
    <>
      {sidebar ? dock : null}
      {children}
      {sidebar ? null : dock}
    </>
  );
};
