import { describe, expect, it, vi } from 'vitest';
import { cssBezier, GD_BEZIER } from '@gymos/ui';
import {
  NOT_FOUND_COPY,
  notFoundActions,
  notFoundArea,
  notFoundEntrance,
  notFoundPanelArea,
  notFoundSizes,
  notFoundWordmarkPlace,
} from './not-found-spec';

// The spec reads only the pure motion modules of @gymos/ui; its index loads React Native.
vi.mock('@gymos/ui', async () => ({
  ...(await import('../../../../ui/src/glass-deck/gd-motion')),
  ...(await import('../../../../ui/src/glass-deck/gd-spring-curve')),
}));

const insets = { top: 47, bottom: 34 };

describe('the 404 area in the panel (owner, 2026-12-15)', () => {
  // The panel's `main` runs under its top bar and already clears the sidebar and the phone dock.
  it('starts below the top bar and its safe-area inset and clears nothing else, padded 24', () => {
    expect(notFoundPanelArea(56, insets)).toEqual({
      top: 47 + 56,
      bottom: 0,
      start: 0,
      end: 0,
      paddingTop: 24,
    });
    expect(notFoundPanelArea(64, { top: 0, bottom: 0 }).top).toBe(64);
  });
});

describe('the 404 area (inbox design.md 5.12, 5.13)', () => {
  it('signed in on the phone: under the safe area, above the dock (safe-b + 84), padded 24', () => {
    expect(notFoundArea('phone', true, insets)).toEqual({
      top: 47,
      bottom: 118,
      start: 0,
      end: 0,
      paddingTop: 24,
    });
  });
  it('signed in from 1280: right of the sidebar (136) to 32 from the edge; 1024 to 1279: 116 and 24', () => {
    expect(notFoundArea('desktop', true, insets)).toEqual({
      top: 0,
      bottom: 0,
      start: 136,
      end: 32,
      paddingTop: 24,
    });
    expect(notFoundArea('compact', true, insets)).toEqual({
      top: 0,
      bottom: 0,
      start: 116,
      end: 24,
      paddingTop: 24,
    });
  });
  it('signed out: no dock, the area reaches the bottom, 76 above the content (desktop: the whole window, 92)', () => {
    expect(notFoundArea('phone', false, insets)).toEqual({
      top: 47,
      bottom: 0,
      start: 0,
      end: 0,
      paddingTop: 76,
    });
    for (const bp of ['compact', 'desktop'] as const)
      expect(notFoundArea(bp, false, insets)).toEqual({
        top: 0,
        bottom: 0,
        start: 0,
        end: 0,
        paddingTop: 92,
      });
  });
  it('the wordmark at 24, safe-t + 24 on the phone; 32, 42 from 1024', () => {
    expect(notFoundWordmarkPlace('phone', insets)).toEqual({ start: 24, top: 71 });
    expect(notFoundWordmarkPlace('compact', insets)).toEqual({ start: 32, top: 42 });
  });
});

describe('the 404 sizes: the phone, and 1024 and up', () => {
  it('phone: deck 200 x 128 (20 above, 28 below), "404" 48/48, title 22/28, line 15/22 4 below at 30ch, buttons 20 below', () => {
    expect(notFoundSizes('phone')).toEqual({
      deck: { width: 200, height: 128, above: 20, below: 28 },
      figure: { size: 48, line: 48 },
      title: { size: 22, line: 28 },
      line: { size: 15, line: 22, above: 4, maxCh: 30 },
      buttonsAbove: 20,
    });
  });
  it('1024 and up: deck 264 x 168 (24, 36), "404" 56/56, title 32/36, line 16/24 8 below at 36ch, buttons 24 below', () => {
    for (const bp of ['compact', 'desktop'] as const)
      expect(notFoundSizes(bp)).toEqual({
        deck: { width: 264, height: 168, above: 24, below: 36 },
        figure: { size: 56, line: 56 },
        title: { size: 32, line: 36 },
        line: { size: 16, line: 24, above: 8, maxCh: 36 },
        buttonsAbove: 24,
      });
  });
});

describe('the ways back (5.12, 5.13, 5.14)', () => {
  it('signed in: "Back to Today" (btn2) to Today and "View clients" (quiet) to Clients', () => {
    expect(notFoundActions(true)).toEqual([
      { label: 'Back to Today', kind: 'btn2', href: '/' },
      { label: 'View clients', kind: 'btnq', href: '/clients' },
    ]);
  });
  it('signed out: one button, "Go to sign in" (btn2)', () => {
    expect(notFoundActions(false)).toEqual([
      { label: 'Go to sign in', kind: 'btn2', href: '/login' },
    ]);
  });
  it('says the title and line as drawn', () => {
    expect(NOT_FOUND_COPY.title).toBe("This screen isn't on the roster");
    expect(NOT_FOUND_COPY.line).toBe("The page doesn't exist, or it was moved.");
  });
});

describe("the 404's entrance (7.9)", () => {
  const card = cssBezier(GD_BEZIER.card);
  it('deals the back card at 80, the middle at 150, the empty place at 220 from translateY(46%) scale(.94), 440 ms on the card curve', () => {
    const deal = notFoundEntrance(true).filter((s) => s.dur === 440);
    expect(deal.map((s) => [s.part, s.delay, s.ease])).toEqual([
      ['back', 80, card],
      ['middle', 150, card],
      ['slot', 220, card],
    ]);
    expect(deal.map((s) => s.keyframes)).toEqual([
      [
        { transform: 'translateY(46%) scale(.94)', opacity: 0 },
        { transform: 'translateY(-20px) scale(0.89)', opacity: 1 },
      ],
      [
        { transform: 'translateY(46%) scale(.94)', opacity: 0 },
        { transform: 'translateY(-10px) scale(0.945)', opacity: 1 },
      ],
      [
        { transform: 'translateY(46%) scale(.94)', opacity: 0 },
        { transform: 'none', opacity: 1 },
      ],
    ]);
  });
  it('then the title, line and buttons rise 12 px on the layout spring (492 ms) at 300, 340, 380', () => {
    const rise = notFoundEntrance(true).filter((s) => s.dur !== 440);
    expect(rise.map((s) => [s.part, s.delay, s.dur])).toEqual([
      ['title', 300, 492],
      ['line', 340, 492],
      ['buttons', 380, 492],
    ]);
    expect(rise[0]?.keyframes).toEqual([
      { opacity: 0, transform: 'translateY(12px)' },
      { opacity: 1, transform: 'none' },
    ]);
    expect(rise[0]?.ease).toMatch(/^linear\(|^cubic-bezier\(/);
  });
  it('signed out, the wordmark rises at 0 and the theme button at 60 as well', () => {
    const parts = notFoundEntrance(false).map((s) => [s.part, s.delay]);
    expect(parts).toContainEqual(['wordmark', 0]);
    expect(parts).toContainEqual(['theme', 60]);
    expect(notFoundEntrance(true).map((s) => s.part)).not.toContain('wordmark');
  });
});
