import { describe, expect, it, vi } from 'vitest';
import { deckLayout, depthTransform, shortCard } from './today-deck-layout';

// The real breakpoints (shared design.md 2), without the kit's React Native parts.
vi.mock('@gymos/ui', () => ({
  gdBreakpoint: (w: number) => (w >= 1280 ? 'desktop' : w >= 1024 ? 'compact' : 'phone'),
}));

describe('deckLayout (design.md 2.1 to 2.4)', () => {
  it('phone: a centred column of at most 520, the dock and safe area below', () => {
    const l = deckLayout(390, 844, 34);
    expect(l).toMatchObject({ bp: 'phone', phone: true, width: 390, top: 80, ring: 44 });
    expect(l.pad.bottom).toBe(34 + 84);
    expect(deckLayout(700, 900, 0).width).toBe(520);
    expect(deckLayout(360, 640, 0)).toMatchObject({ narrow: true, tiny: true });
  });

  it('compact desktop: 272 and 256 columns, the 88 ring, the deck 196 down', () => {
    const l = deckLayout(1100, 800, 0);
    expect(l).toMatchObject({ bp: 'compact', ring: 88, top: 196, skipIconOnly: true });
    expect(l.cols).toEqual({ start: 272, end: 256, gap: 16 });
    expect(l.ch).toBe(Math.min(620, 800 - 196 - 128));
  });

  it('desktop: 372 and 356 columns, a card of at most 440 by 620', () => {
    const l = deckLayout(1600, 1000, 0);
    expect(l).toMatchObject({ bp: 'desktop', ring: 120, top: 136, ch: 620, cardWidth: 440 });
    expect(l.hero).toBe(224);
  });
});

describe('the stack', () => {
  it('each step back is 36 px up and 5.5% smaller', () => {
    expect(depthTransform(2)).toBe('translateY(-72px) scale(0.89)');
  });

  it('a short card drops the note, then the reason', () => {
    expect(shortCard(600)).toMatchObject({ noNote: false, noReason: false });
    expect(shortCard(300)).toMatchObject({ noNote: true, noReason: false });
    expect(shortCard(250)).toMatchObject({ noNote: true, noReason: true });
  });
});
