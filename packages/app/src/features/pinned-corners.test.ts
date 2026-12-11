import { describe, expect, it, vi } from 'vitest';
import { GD_SEARCH } from '@gymos/ui';
import { GD_SCREEN_SCROLL_GUTTER } from '../glass-deck/gd-screen-scroll-web-css';
import { TOOLS_PANE_RADIUS } from './tools-deck/tools-pane';

// The ui package's entry loads React Native, which this runner cannot parse; the plate's numbers are plain data.
vi.mock('@gymos/ui', async () => await import('../../../ui/src/glass-deck/gd-search-spec'));

/**
 * How deep (px) a box with its own corner radius `r`, whose top-left corner sits `dx`, `dy` in from the
 * scroller's padding-box corner, reaches outside a clip rounded `R` there. 0 means nothing of it is cut.
 * Samples the box's outline near the corner: its own arc and its two straight edges up to the clip's curve.
 */
const cornerCut = (R: number, dx: number, dy: number, r: number): number => {
  const outline: [number, number][] = [];
  for (let a = 0; a <= 90; a += 0.5) {
    const t = (a * Math.PI) / 180;
    outline.push([dx + r - r * Math.cos(t), dy + r - r * Math.sin(t)]);
  }
  for (let s = 0; s <= R; s += 0.25) outline.push([dx + r + s, dy], [dx, dy + r + s]);
  let worst = 0;
  for (const [x, y] of outline) {
    if (x >= R || y >= R) continue;
    worst = Math.max(worst, Math.hypot(R - x, R - y) - R);
  }
  return worst;
};

// What sits in the scroller's top corners while it is pinned: the pinned plate or pane itself, flush with the
// column's sides (the content has no side padding on these screens) and stuck at top 0.
const PINNED = [
  {
    screen: 'Clients (phone) plate',
    R: GD_SEARCH.plate.radius,
    first: { dx: 0, dy: 0, r: GD_SEARCH.plate.radius },
  },
  {
    screen: 'Inbox plate',
    R: GD_SEARCH.plate.radius,
    first: { dx: 0, dy: 0, r: GD_SEARCH.plate.radius },
  },
  {
    screen: 'Tools (phone) results pane',
    R: TOOLS_PANE_RADIUS,
    first: { dx: 0, dy: 0, r: TOOLS_PANE_RADIUS },
  },
];

describe('the pinned scroller corner meets the pinned glass exactly', () => {
  it.each(PINNED)('$screen: nothing in the corner crosses the rounded clip', ({ R, first }) => {
    expect(cornerCut(R, first.dx, first.dy, first.r)).toBeLessThan(0.01);
  });

  it('would cut a radius-14 control flush in a 44-rounded wide scroller (why wide is square now)', () => {
    // The research case: "New client"-sized corner, padded back by the 16 px gutter, against the old 44 clip.
    expect(cornerCut(44, GD_SCREEN_SCROLL_GUTTER, 0, 14)).toBeGreaterThan(3);
  });

  it('would cut a square-cornered row flush in a 24-rounded clip (why rest stays square)', () => {
    expect(cornerCut(24, 0, 0, 0)).toBeGreaterThan(9);
  });
});
