'use client';

import { Suspense } from 'react';
import { fillRouteIds, type RouteIdsDraw } from './route-ids-fill';
import { RouteIdsResolved } from './route-ids-resolved';
import type { Crumb } from './route-map';

/**
 * The top bar's id-specific part: crumb hrefs and the client's name. In the static shell of a `[clientId]` route
 * it draws the same labels, the name in its loading text ("Client", `useClientName`), until the URL is known.
 */
export const RouteIds = ({ crumbs, draw }: { crumbs: Crumb[]; draw: RouteIdsDraw }) => (
  <Suspense fallback={draw(fillRouteIds(crumbs, {}), '')}>
    <RouteIdsResolved crumbs={crumbs} draw={draw} />
  </Suspense>
);
