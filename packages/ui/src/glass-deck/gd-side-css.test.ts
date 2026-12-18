import { describe, expect, it } from 'vitest';
import {
  GD_SIDE_CLEAR,
  GD_SIDE_EASE,
  GD_SIDE_START,
  GD_SIDE_VAR_CSS,
  gdSideAt,
  gdSideBrandStyle,
  gdSideMoveCss,
  gdSideTransition,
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

describe('the sidebar toggle motion (9.33)', () => {
  it('transitions the chevron and the brand on the width move curve once the sidebar has moved', () => {
    expect(gdSideTransition('transform', true)).toEqual({
      transition: `transform ${GD_SIDE_EASE}`,
    });
    expect(gdSideTransition('opacity', true)).toEqual({ transition: `opacity ${GD_SIDE_EASE}` });
  });

  it('has no transition while motion is off (reduced motion, or load with a saved compact state)', () => {
    expect(gdSideTransition('transform', false)).toEqual({});
    expect(gdSideTransition('opacity', false)).toEqual({});
  });
});

describe('the brand beside the compact sidebar (9.33)', () => {
  it('is faded out and takes no pointer or selection when compact', () => {
    expect(gdSideBrandStyle(true)).toEqual({
      opacity: 0,
      pointerEvents: 'none',
      userSelect: 'none',
    });
  });

  it('is visible and interactive-neutral when open', () => {
    expect(gdSideBrandStyle(false)).toEqual({ opacity: 1 });
  });
});
