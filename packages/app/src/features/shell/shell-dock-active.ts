import { gdDockActive, type GdDockHref } from '../../glass-deck/gd-dock/gd-dock-items';
import { matchRoute } from './route-map';

/** The dock's current item: the route's, and none on the 404, even under a dock item's path (inbox design.md 5.12). */
export const shellDockActive = (pathname: string): GdDockHref | null =>
  matchRoute(pathname) === undefined ? null : gdDockActive(pathname);
