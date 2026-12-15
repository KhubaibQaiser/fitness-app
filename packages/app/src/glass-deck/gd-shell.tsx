'use client';

import type { ReactNode } from 'react';
import { useGdShell } from './use-gd-shell';

export type GdShellProps = {
  /** False until the shell knows the window (after hydration on a hard load; true on the first commit of a client
   * navigation): no navigation is drawn before that. */
  ready: boolean;
  /** The dock (`GdDock`); `enters` is false when it is only re-seated across 1024 (9.33). Drawn only when `ready`. */
  dock: (enters: boolean) => ReactNode;
  children: ReactNode;
};

/**
 * The app shell's one navigation around the screens (shared 9.3, 9.33), seated for the keyboard: the sidebar
 * before the content from 1024, the dock after it under 1024. It is mounted once, above the routes, so its
 * thumb slides from item to item and it enters once.
 */
export const GdShell = ({ ready, dock: drawDock, children }: GdShellProps) => {
  const { sidebar, enters } = useGdShell(ready);
  // The content keeps its slot, so a crossing of 1024 never moves it in the document (its scroll stays).
  const dock = ready ? drawDock(enters) : null;
  return (
    <>
      {sidebar ? dock : null}
      {children}
      {sidebar ? null : dock}
    </>
  );
};
