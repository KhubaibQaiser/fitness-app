'use client';

import { GdEmptyNote } from '../glass-deck/gd-empty-note/gd-empty-note';
import { useRouteRetry, type RouteRetryInput } from './use-route-retry';

export type RouteErrorProps = RouteRetryInput & {
  /** The screen's own first-load error wording (Clients: "Can't load your clients"; Today: "Can't load today"). */
  title: string;
  line: string;
};

/** Retry's label: the wording every screen's first-load error uses today. */
export const ROUTE_RETRY_LABEL = 'Try again';

/**
 * A route's `error.tsx` body (ADR-0028 W6): the empty-state note in its error form (shared design 9.7, as
 * Clients approved it), the `alert` disc, the screen's title and line, and Retry, which resets the failed query.
 */
export const RouteError = ({ title, line, ...retry }: RouteErrorProps) => (
  <GdEmptyNote
    icon="alert"
    title={title}
    line={line}
    action={{ label: ROUTE_RETRY_LABEL, onPress: useRouteRetry(retry) }}
  />
);
