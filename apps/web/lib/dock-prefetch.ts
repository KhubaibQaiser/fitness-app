/** The five dock and sidebar destinations (`GD_DOCK_ITEMS`; a test keeps the two lists equal). */
export const DOCK_ROUTES = ['/', '/clients', '/notifications', '/tools', '/settings'] as const;

export type Prefetcher = {
  prefetch: (href: string, options: { onInvalidate: () => void }) => void;
};

/**
 * Prefetches every dock route, and again each time Next says that route's prefetch went stale (`onInvalidate`),
 * as the prefetching guide's manual-link recipe does. Returns the cleanup that stops the repeats.
 */
export const prefetchDock = (router: Prefetcher): (() => void) => {
  let stopped = false;
  const run = (route: string) => {
    if (!stopped) router.prefetch(route, { onInvalidate: () => run(route) });
  };
  DOCK_ROUTES.forEach(run);
  return () => {
    stopped = true;
  };
};
