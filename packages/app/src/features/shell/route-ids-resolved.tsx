'use client';

import { useParams } from 'solito/navigation';
import { fillRouteIds, type RouteIdsDraw } from './route-ids-fill';
import type { Crumb } from './route-map';

/** The leaf that reads the URL's ids. While Next builds the static shell they are unknown, so it waits. */
export const RouteIdsResolved = ({ crumbs, draw }: { crumbs: Crumb[]; draw: RouteIdsDraw }) => {
  const params: Partial<Record<string, string>> = useParams<Record<string, string>>();
  return draw(fillRouteIds(crumbs, params), params.clientId ?? '');
};
