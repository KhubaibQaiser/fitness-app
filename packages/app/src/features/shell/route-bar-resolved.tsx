'use client';

import type { RouteBarDraw } from './route-bar';
import { breadcrumbs, clientIdOf, matchRoute } from './route-map';
import { useWebPathname } from './use-web-pathname';

/** The leaf that reads the URL. While Next builds the static shell of a `[clientId]` route it is unknown, so it waits. */
export const RouteBarResolved = ({ draw }: { draw: RouteBarDraw }) => {
  const pathname = useWebPathname('RouteBar');
  const entry = matchRoute(pathname);
  return draw(
    { crumbs: breadcrumbs(pathname), title: entry?.label, task: entry?.task ?? false },
    clientIdOf(pathname) ?? '',
  );
};
