import { activeNavHref, type PrimaryNavHref } from './primary-nav';
import { matchRoute } from './route-map';

export type AppRouteChromePolicy = {
  pathname: string;
  /** The tab that owns the route: its item is the selected one. */
  activeHref: PrimaryNavHref | null;
  /** Only task screens hide the tab bar (F6 requirement 8, O71); read screens keep it. */
  allowMobileTabBar: boolean;
};

export const getAppRouteChromePolicy = (pathname: string): AppRouteChromePolicy => ({
  pathname,
  activeHref: activeNavHref(pathname),
  allowMobileTabBar: !(matchRoute(pathname)?.task ?? false),
});
