'use client';

import { Suspense, type ReactNode } from 'react';
import { RouteBarResolved } from './route-bar-resolved';
import type { Crumb } from './route-map';

/** What the panel's top bar shows for the URL on show. */
export type RouteBarModel = {
  /** Real hrefs; none on a tab root. A null label is the client the route is about. */
  crumbs: Crumb[];
  /** The route's label; null is the client the route is about; undefined draws no title. */
  title: string | null | undefined;
  /** A task screen: the headline title and Close. */
  task: boolean;
};

/** Draws the top bar's route part from the model and the client's id ('' while unknown). */
export type RouteBarDraw = (bar: RouteBarModel, clientId: string) => ReactNode;

const UNKNOWN: RouteBarModel = { crumbs: [], title: undefined, task: false };

/**
 * The panel top bar's URL leaf (Next's breadcrumbs-in-a-layout pattern, `layout.md`; ADR-0028 O363): the title,
 * crumbs and Close come from the URL. In the static shell of a `[clientId]` route the URL is unknown, so the bar
 * draws without them until hydration.
 */
export const RouteBar = ({ draw }: { draw: RouteBarDraw }) => (
  <Suspense fallback={draw(UNKNOWN, '')}>
    <RouteBarResolved draw={draw} />
  </Suspense>
);
