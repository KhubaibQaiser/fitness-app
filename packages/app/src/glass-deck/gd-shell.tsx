'use client';

import type { ReactNode } from 'react';
import { GdDock, type GdDockProps } from './gd-dock';
import { useGdShell } from './use-gd-shell';

export type GdShellProps = Pick<GdDockProps, 'active' | 'onNavigate'> & {
  /** Changes when the screen enters again, so the navigation enters with it. */
  entranceKey?: number;
  /** False until the screen knows the window (its first client frame): no navigation is drawn before that. */
  ready: boolean;
  children: ReactNode;
};

/**
 * The app shell of a Glass Deck screen (shared 9.3, 9.33): the screen's content and the one navigation,
 * seated for the keyboard: the sidebar before the content from 1024, the dock after it under 1024.
 */
export const GdShell = ({ active, onNavigate, entranceKey = 0, ready, children }: GdShellProps) => {
  const { sidebar, enters } = useGdShell(entranceKey, ready);
  if (!ready) return children;
  const dock = <GdDock key={entranceKey} active={active} onNavigate={onNavigate} enters={enters} />;
  return (
    <>
      {sidebar ? dock : null}
      {children}
      {sidebar ? null : dock}
    </>
  );
};
