import type { PerMode } from './mode';

/**
 * The light that crosses the primary button while it waits (shared design.md 9.14): the on-lens colour,
 * thinned. Two plain tokens, not `color-mix` with `transparent`, which gave the gradient a hard edge.
 * Kept apart from `GLASS_DECK_COLORS`, whose test compares every entry with the tables of sections 2 to 4.
 */
export const GD_LIGHT_SWEEP: PerMode<{ ls: string; ls0: string }> = {
  light: { ls: 'rgba(242,247,246,.28)', ls0: 'rgba(242,247,246,0)' },
  dark: { ls: 'rgba(6,20,23,.2)', ls0: 'rgba(6,20,23,0)' },
};
