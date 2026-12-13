import type { ReactNode } from 'react';
import type { Crumb } from './route-map';

/**
 * Crumb hrefs with the pattern's `[param]` segments filled from the URL's params. While a param is unknown (the
 * static shell, before the URL streams in) its crumb links to the tab's root, never to a malformed address.
 */
export const fillRouteIds = (
  crumbs: Crumb[],
  params: Readonly<Record<string, string | undefined>>,
): Crumb[] => {
  const root = crumbs[0]?.href ?? '/';
  return crumbs.map((crumb) => {
    const keys = [...crumb.href.matchAll(/\[([^\]]+)\]/g)].map((m) => m[1] ?? '');
    if (keys.some((key) => !params[key])) return { ...crumb, href: root };
    return {
      ...crumb,
      href: crumb.href.replace(/\[([^\]]+)\]/g, (_, key: string) => params[key] ?? ''),
    };
  });
};

/** Draws the top bar's id-specific part from crumbs with real hrefs and the client's id ('' while unknown). */
export type RouteIdsDraw = (crumbs: Crumb[], clientId: string) => ReactNode;
