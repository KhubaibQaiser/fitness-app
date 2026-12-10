'use client';

import { breadcrumbs, matchRoute } from './route-map';
import { useAppChrome } from './use-app-chrome';
import { usePaletteShortcut } from './use-command-palette';
import { useNavTransition } from './use-nav-transition';

/** Everything the web shell draws from: the route, the palette and the transition. The navigation has its own hook (`use-shell-nav.ts`). */
export const useAppShell = () => {
  const chrome = useAppChrome();
  const { pathname } = chrome;
  const palette = usePaletteShortcut();
  return {
    chrome,
    crumbs: breadcrumbs(pathname),
    // The phone top bar's title: the route's label, or null for the client the route is about.
    title: matchRoute(pathname)?.label,
    // On a client route the second segment is the client id; its crumb is the client's name.
    clientId: pathname.split('/')[2] ?? '',
    palette,
    overlay: palette.open ? ('palette' as const) : ('none' as const),
    transition: useNavTransition(pathname),
  };
};

export type AppShellModel = ReturnType<typeof useAppShell>;
