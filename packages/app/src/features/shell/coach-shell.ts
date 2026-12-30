import { GD_DOCK, GD_MS } from '@gymos/ui';
import {
  GD_DOCK_ITEMS,
  gdDockActive,
  type GdDockHref,
} from '../../glass-deck/gd-dock/gd-dock-items';

/**
 * Native: each dock item's own tab stack, the Expo Router group under `apps/mobile/app/(coach)/` (shared 9.3
 * "On native", O409). The Inbox is its own stack, so the dock marks it current, and it has no back button (O420).
 */
const STACKS = {
  '/': '(today)',
  '/clients': '(clients)',
  '/notifications': '(inbox)',
  '/tools': '(tools)',
  '/settings': '(account)',
} as const satisfies Record<GdDockHref, string>;

export type CoachTabStack = (typeof STACKS)[GdDockHref];

/** The five tabs in the dock's order. */
export const COACH_TABS = GD_DOCK_ITEMS.map(({ id }) => ({ href: id, stack: STACKS[id] }));

/** The tab a path stands in: its dock item's stack, and Today's for a path under none. */
export const coachTabStack = (pathname: string): CoachTabStack =>
  STACKS[gdDockActive(pathname) ?? '/'];

/**
 * The dock going away while the keyboard is open (9.3 "On native"), the web's form move (check-in 5.23): it
 * leaves 40 below its own height over 180 ms and fades back over 240 ms; under reduced motion it only fades.
 */
export const coachDockAwayMotion = (reduced: boolean) =>
  reduced
    ? { translateY: 0, leaveMs: GD_MS.reduced, fadeInMs: GD_MS.reduced }
    : { translateY: GD_DOCK.phone.height + 40, leaveMs: 180, fadeInMs: GD_MS.move };
