'use client';

import { TaskClientLine } from './task-client-line';
import { useRouteClientId } from './use-route-client-id';

/**
 * A task screen's client line inside a static shell's skeleton (`AppScreen` under `StaticRoute`). The client comes
 * from the URL, which the static shell cannot read, so `AppScreen` draws this in its own Suspense: nothing until
 * the shell hydrates, then the line, the way `RouteBar` reads the URL (ADR-0028 O363, W4).
 */
export const StaticTaskClientLine = () => {
  const clientId = useRouteClientId(true);
  return clientId === null ? null : <TaskClientLine clientId={clientId} />;
};
