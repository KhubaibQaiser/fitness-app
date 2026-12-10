import { describe, expect, it } from 'vitest';
import {
  GD_SIDE_CLEAR,
  GD_SIDE_START,
  GD_SIDE_VAR_CSS,
  gdSideAt,
  gdSideMoveCss,
} from './gd-side-css';

describe('the content start as CSS (9.33)', () => {
  it('falls back to 248 and is 96 beside the compact sidebar', () => {
    expect(GD_SIDE_START).toBe('var(--gd-side-start,248px)');
    expect(GD_SIDE_VAR_CSS).toBe(
      ':root{--gd-side-start:248px}:root:has([data-gd-compact]){--gd-side-start:96px}',
    );
  });

  it('derives the clear width and the veil edges from it', () => {
    expect(GD_SIDE_CLEAR).toBe('calc(var(--gd-side-start,248px) + 16px)');
    expect(gdSideAt(212)).toBe('calc(var(--gd-side-start,248px) + 212px)');
  });

  it('moves a column only after a toggle and never under reduced motion', () => {
    const css = gdSideMoveCss('.col');
    expect(css.startsWith('@media (prefers-reduced-motion:no-preference){')).toBe(true);
    expect(css).toContain(':root:has([data-gd-moving]) .col{transition:inset-inline-start 240ms');
  });
});
