'use client';

import { breadcrumbs, matchRoute } from './route-map';
import { useAppChrome } from './use-app-chrome';
import { usePaletteShortcut } from './use-command-palette';

/**
 * Everything the web shell draws from: the route's pattern and the palette. The navigation has its own hook
 * (`use-shell-nav.ts`). What needs the URL itself (the client's id, the route transition) is read in Suspense
 * leaves (`route-ids.tsx`, `route-transition.tsx`), so the rest is known when Next builds the static shell.
 */
export const useAppShell = () => {
  const chrome = useAppChrome();
  const { pathname: pattern } = chrome;
  const palette = usePaletteShortcut();
  return {
    chrome,
    // Hrefs keep the pattern's `[clientId]`; `RouteIds` fills them in from the URL.
    crumbs: breadcrumbs(pattern),
    // The phone top bar's title: the route's label, or null for the client the route is about.
    title: matchRoute(pattern)?.label,
    palette,
    overlay: palette.open ? ('palette' as const) : ('none' as const),
  };
};

export type AppShellModel = ReturnType<typeof useAppShell>;
