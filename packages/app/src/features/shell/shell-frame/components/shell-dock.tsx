'use client';

import { GdDock } from '../../../../glass-deck/gd-dock/gd-dock';
import type { GdDockHref } from '../../../../glass-deck/gd-dock/gd-dock-items';
import { useShellNav } from '../../use-shell-nav';

/** The shell's dock, current item from the URL. Drawn only once the shell is ready, so it reads the URL then. */
export const ShellDock = ({
  current,
  enters,
}: {
  current: GdDockHref | undefined;
  enters: boolean;
}) => {
  const nav = useShellNav(current);
  return <GdDock active={nav.active} onNavigate={nav.go} enters={enters} />;
};
