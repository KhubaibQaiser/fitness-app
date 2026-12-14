'use client';

import { usePathname } from 'solito/navigation';
import type { RouteBarDraw } from './route-bar';
import { breadcrumbs, clientIdOf, matchRoute } from './route-map';

/** The leaf that reads the URL. While Next builds the static shell of a `[clientId]` route it is unknown, so it waits. */
export const RouteBarResolved = ({ draw }: { draw: RouteBarDraw }) => {
  const pathname = usePathname() ?? '/';
  const entry = matchRoute(pathname);
  return draw(
    { crumbs: breadcrumbs(pathname), title: entry?.label, task: entry?.task ?? false },
    clientIdOf(pathname) ?? '',
  );
};
