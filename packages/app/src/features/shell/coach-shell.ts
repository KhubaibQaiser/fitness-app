import { GD_DOCK, GD_MS, motion } from '@gymos/ui';
import { GD_DOCK_ITEMS, gdDockActive, type GdDockHref } from '../../glass-deck/gd-dock-items';

/**
 * Native: each dock item's own tab stack, the Expo Router group under `apps/mobile/app/(coach)/` (shared 9.3
 * "On native", O409). The Inbox is its own stack, so the dock marks it current and Back returns to Today.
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
 * Whether a tab's screens stand on the plain canvas panel above the dock (9.33 "On native"): every stack whose
 * screens are not rebuilt yet. Today is Glass Deck and draws on the sky. Each stack drops out when rebuilt.
 */
export const onCanvasPanel = (stack: string): boolean => stack !== STACKS['/'];

/** A dock switch is the web's peer route change, a crossfade (motion.md 4.2); 120 ms under reduced motion (O409). */
export const coachTabFadeMs = (reduced: boolean): number =>
  reduced ? motion.duration.reducedFade : motion.duration.base;

/**
 * The dock going away while the keyboard is open (9.3 "On native"), the web's form move (check-in 5.23): it
 * leaves 40 below its own height over 180 ms and fades back over 240 ms; under reduced motion it only fades.
 */
export const coachDockAwayMotion = (reduced: boolean) =>
  reduced
    ? { translateY: 0, leaveMs: GD_MS.reduced, fadeInMs: GD_MS.reduced }
    : { translateY: GD_DOCK.phone.height + 40, leaveMs: 180, fadeInMs: GD_MS.move };
