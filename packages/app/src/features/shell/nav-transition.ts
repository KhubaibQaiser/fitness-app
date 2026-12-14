import { activeNavHref } from './primary-nav';

export type NavTransition = 'none' | 'nav-peer' | 'nav-forward' | 'nav-back';

const depth = (path: string) => path.split('/').filter(Boolean).length;

/**
 * The web route transition (F6 requirement 3, motion.md §4.2): another tab crossfades, a deeper route
 * slides forward, a shallower one mirrors it. Browser Back never gets here: it carries no transition type, and
 * React skips view transitions on popstate.
 */
export const navTransition = (from: string, to: string): NavTransition => {
  if (from === to) return 'none';
  if (activeNavHref(from) !== activeNavHref(to)) return 'nav-peer';
  const delta = depth(to) - depth(from);
  if (delta > 0) return 'nav-forward';
  if (delta < 0) return 'nav-back';
  return 'nav-peer';
};

/**
 * A navigation's `transitionTypes` (Next `push` and `replace`): from the path on show to `href`'s path. None for an
 * href that is not an app path (an external or protocol-relative URL), which leaves the app anyway.
 */
export const navTransitionTypes = (from: string, href: string): NavTransition[] =>
  href.startsWith('/') && !href.startsWith('//')
    ? [navTransition(from, href.replace(/[?#].*$/s, ''))]
    : [];
