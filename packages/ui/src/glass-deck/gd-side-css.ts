import { GD_SHELL, gdContentStart } from './gd-controls-spec';
import { GD_BEZIER, GD_MS } from './gd-motion';

/** The content's left edge as CSS (9.33): `--gd-side-start`, 248 unless the compact sidebar is on. */
export const GD_SIDE_START = `var(--gd-side-start,${GD_SHELL.pad.start}px)`;
/** `n` px past the content's left edge. */
export const gdSideAt = (n: number): string => `calc(${GD_SIDE_START} + ${n}px)`;
/** What a desktop column keeps clear at its end when it is a share of the width: the start edge and the 16 px end pad. */
export const GD_SIDE_CLEAR = `calc(${GD_SIDE_START} + ${GD_SHELL.pad.end}px)`;

/** The sidebar's width move (240 ms, the `out` curve); reduced motion has none. */
export const GD_SIDE_EASE = `${GD_MS.move}ms cubic-bezier(${GD_BEZIER.out.join(',')})`;

/**
 * The sidebar toggle's own motion (9.33): the chevron's turn and the brand's fade share the width move's
 * duration and curve. `motion` is false under reduced motion and until the first toggle, so a saved compact
 * state paints settled.
 */
export const gdSideTransition = (property: 'transform' | 'opacity', motion: boolean) =>
  motion ? { transition: `${property} ${GD_SIDE_EASE}` } : {};

/** The brand's compact state (9.33): faded out, and no longer a click or selection target over the content edge. */
export const gdSideBrandStyle = (compact: boolean) =>
  compact
    ? ({ opacity: 0, pointerEvents: 'none', userSelect: 'none' } as const)
    : ({ opacity: 1 } as const);

/** A column that follows the sidebar's width once the person has toggled it (`data-gd-moving`), not on load. */
export const gdSideMoveCss = (selector: string): string =>
  `@media (prefers-reduced-motion:no-preference){:root:has([data-gd-moving]) ${selector}{transition:inset-inline-start ${GD_SIDE_EASE},width ${GD_SIDE_EASE}}}`;

/** Sets the variable on the root while the compact sidebar is drawn (`data-gd-compact` on the navigation). */
export const GD_SIDE_VAR_CSS =
  `:root{--gd-side-start:${gdContentStart(false)}px}` +
  `:root:has([data-gd-compact]){--gd-side-start:${gdContentStart(true)}px}`;
