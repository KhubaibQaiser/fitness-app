import { activeNavHref, type PrimaryNavHref } from './primary-nav';
import { matchRoute, type RouteEntry } from './route-map';

export type AppRouteChromePolicy = {
  pathname: string;
  /** The tab that owns the route: its item is the selected one. */
  activeHref: PrimaryNavHref | null;
  /** Only task screens hide the tab bar (F6 requirement 8, O71); read screens keep it. */
  allowMobileTabBar: boolean;
  /** A Glass Deck screen: the shell draws no bars and the screen owns the viewport (`RouteEntry.fullViewport`). */
  fullViewport: boolean;
};

/** Whether a route opted in to owning the viewport. Routes of the old shell never have. */
export const ownsViewport = (entry: RouteEntry | undefined): boolean =>
  entry?.fullViewport === true;

export const getAppRouteChromePolicy = (pathname: string): AppRouteChromePolicy => ({
  pathname,
  activeHref: activeNavHref(pathname),
  allowMobileTabBar: !(matchRoute(pathname)?.task ?? false),
  // No route at all is the Glass Deck 404 (inbox design.md 5.12), which owns the viewport too.
  fullViewport: matchRoute(pathname) === undefined || ownsViewport(matchRoute(pathname)),
});
