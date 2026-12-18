'use client';

import type { ReactNode } from 'react';
import { matchRoute } from './route-map';
import { StaticRouteContext } from './static-route-context';

/**
 * Names the route a `loading.tsx` stands in for. Under Cache Components the fallback is the static shell, where a
 * read of the URL or params suspends the prerender (Next `migrating-to-cache-components.md:716`), so an
 * `AppScreen` inside takes its chrome from this pattern instead and draws the task client line in its own leaf
 * (ADR-0028 W4). The pattern must be a row of the route map, spelled as the row is: a typo would draw the wrong chrome.
 */
export const StaticRoute = ({ pattern, children }: { pattern: string; children: ReactNode }) => {
  if (matchRoute(pattern)?.pattern !== pattern)
    throw new Error(`StaticRoute: "${pattern}" is not a pattern of the route map`);
  return <StaticRouteContext value={pattern}>{children}</StaticRouteContext>;
};
