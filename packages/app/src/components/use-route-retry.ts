'use client';

import { useQueryErrorResetBoundary } from '@tanstack/react-query';
import { useEffect } from 'react';

export type RouteRetryInput = {
  /** What the route's `error.tsx` caught (Next passes it as-is; it may not be an `Error`). */
  error: unknown;
  /** Next's `reset` from `error.tsx`: re-renders the route's segment. */
  reset: () => void;
  /** The route's name, for the log line. */
  route: string;
};

/**
 * Logs what the route caught once, and returns Retry: reset the query error boundary first, so the failed
 * suspense query runs again on the re-render, then clear the route's error state (ADR-0028 Decision 3).
 */
export const useRouteRetry = ({ error, reset, route }: RouteRetryInput) => {
  const queries = useQueryErrorResetBoundary();
  useEffect(
    function logRouteError() {
      console.error(`route error: ${route}`, error);
    },
    [error, route],
  );
  return () => {
    queries.reset();
    reset();
  };
};
