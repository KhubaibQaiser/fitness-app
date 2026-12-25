import { describe, expect, it, vi } from 'vitest';
import { deckLayout, depthTransform, shortCard } from './today-deck-layout';

// The real breakpoints (shared design.md 2), without the kit's React Native parts.
vi.mock('@gymos/ui', () => ({
  gdBreakpoint: (w: number) => (w >= 1280 ? 'desktop' : w >= 1024 ? 'compact' : 'phone'),
  GD_SHELL: {
    pad: { top: 24, end: 16, bottom: 24, start: 248 },
    headerHeight: 76,
    wideMinPx: 1440,
  },
  gdShellGutter: (w: number) => (w >= 1440 ? 24 : 16),
}));

describe('deckLayout (design.md 2.1 to 2.4)', () => {
  it('phone: a centred column of at most 520, the dock and safe area below', () => {
    const l = deckLayout(390, 844, 34);
    expect(l).toMatchObject({ bp: 'phone', phone: true, width: 390, top: 80, ring: 44 });
    expect(l.pad.bottom).toBe(34 + 84);
    expect(deckLayout(700, 900, 0).width).toBe(520);
    expect(deckLayout(1440, 900, 0).pad.start).toBe(248);
    expect(deckLayout(1440, 900, 0, 96).pad.start).toBe(96);
    expect(deckLayout(360, 640, 0)).toMatchObject({ narrow: true, tiny: true });
  });
});

// Today design.md 2.5 (O281 to O283): the measured boxes and the width bands, in the sidebar shell.
describe('deckLayout in the sidebar shell (design.md 2.5)', () => {
  // window, queue, card, detail, gutter, ring, card height
  it.each([
    [1024, 768, 304, 440, 0, 16, 52, 484],
    [1100, 760, 372, 440, 0, 16, 52, 476],
    [1167, 800, 372, 440, 0, 16, 52, 516],
    [1168, 800, 272, 344, 256, 16, 88, 516],
    [1264, 800, 272, 440, 256, 16, 88, 516],
    [1280, 800, 280, 440, 264, 16, 88, 516],
    [1440, 1000, 352, 440, 336, 24, 120, 620],
    [1440, 760, 352, 440, 336, 24, 120, 476],
    [1524, 900, 372, 440, 400, 24, 120, 616],
    [1920, 1080, 372, 440, 400, 24, 120, 620],
    [2560, 1300, 372, 440, 400, 24, 120, 620],
  ])('%i x %i: queue %i, card %i, detail %i, gutter %i, ring %i, card %i tall', (...row) => {
    const [w, h, queue, card, detail, gap, ring, ch] = row;
    const l = deckLayout(w, h, 0);
    expect(l.cols).toEqual({ start: queue, end: detail, gap });
    expect([l.cardWidth, l.stageWidth, l.ring, l.ch]).toEqual([card, card, ring, ch]);
    expect(l.pad).toEqual({ top: 24, end: 16, bottom: 24, start: 248 });
    expect(l.top).toBe(156);
  });

  it('1024 to 1167: two panes, and the card turns over for the detail as on the phone', () => {
    expect(deckLayout(1024, 768, 0)).toMatchObject({ phone: false, turns: true, week: 'header' });
    expect(deckLayout(1167, 768, 0).turns).toBe(true);
    expect(deckLayout(1168, 768, 0)).toMatchObject({ turns: false, week: 'compact' });
    expect(deckLayout(1440, 768, 0)).toMatchObject({ turns: false, week: 'desktop' });
    expect(deckLayout(390, 844, 0).turns).toBe(true);
  });

  it('the compact card (padding 24, icon-only Skip 56) only while the card is under 440: 1168 to 1263', () => {
    expect(deckLayout(1168, 800, 0)).toMatchObject({
      bp: 'compact',
      cardPad: 24,
      skipWidth: 56,
      skipIconOnly: true,
    });
    expect(deckLayout(1263, 800, 0)).toMatchObject({ bp: 'compact', cardPad: 24 });
    for (const w of [1024, 1100, 1264, 1280, 1440])
      expect(deckLayout(w, 800, 0)).toMatchObject({
        bp: 'desktop',
        cardPad: 32,
        skipWidth: 96,
        skipIconOnly: false,
      });
  });

  it("the compact tabs follow the tabs' own width: under 340, which is 1024 to 1059 and 1168 to 1399", () => {
    const compact = (w: number) => deckLayout(w, 800, 0).tabsCompact;
    expect([1024, 1059, 1168, 1399].map(compact)).toEqual([true, true, true, true]);
    expect([1060, 1167, 1400, 1440].map(compact)).toEqual([false, false, false, false]);
  });

  it('the content ends at 1508 from 1524 wide: the rest is open sky (O283)', () => {
    const end = (w: number) => {
      const l = deckLayout(w, 900, 0);
      return l.pad.start + l.cols.start + l.cardWidth + l.cols.end + 2 * l.cols.gap;
    };
    expect(end(1524)).toBe(1508);
    expect(end(1920)).toBe(1508);
    expect(end(1440)).toBe(1424);
  });

  it('the hero ring is at most 224', () => {
    expect(deckLayout(1600, 1000, 0).hero).toBe(224);
  });
});

describe('a window too short for the card (#700)', () => {
  it('phone: the graph shrinks, then the cards behind go one by one, then the screen scrolls', () => {
    const at = (height: number, safe = 0) => {
      const l = deckLayout(390, height, safe);
      const card = l.minHeight - 168 - l.top - 8 - 62 - 84 - safe;
      return [l.cardsBehind, card, l.minHeight > height];
    };
    expect(at(690)).toEqual([2, 288, false]);
    expect(at(689)).toEqual([1, 323, false]);
    expect(at(654)).toEqual([1, 288, false]);
    expect(at(653)).toEqual([0, 323, false]);
    expect(at(618)).toEqual([0, 288, false]);
    expect(at(617)).toEqual([2, 340, true]);
    expect(at(652, 34)).toEqual([0, 288, false]);
    expect(at(651, 34)).toEqual([2, 340, true]);
  });

  it('phone: when it scrolls, the buttons open below the dock and not behind it', () => {
    for (const safe of [0, 34])
      for (let height = 300; height < 618 + safe; height += 1) {
        const buttonTop = 168 + deckLayout(390, height, safe).top + 340 + 8 + 8;
        expect(buttonTop).toBeGreaterThanOrEqual(height - safe - 12 - 1);
      }
  });

  it('phone: under 618 and the safe area the screen asks for a 340 card and scrolls', () => {
    expect(deckLayout(720, 450, 0).minHeight).toBe(402 + 340);
    expect(deckLayout(844, 390, 21).minHeight).toBe(402 + 21 + 340);
    expect(deckLayout(375, 553, 0).minHeight).toBe(402 + 340);
  });

  it('desktop: the card is 340 tall and the screen scrolls to it', () => {
    expect(deckLayout(1280, 500, 0)).toMatchObject({ ch: 340, minHeight: 156 + 128 + 340 });
    expect(deckLayout(1024, 544, 0)).toMatchObject({ ch: 340, minHeight: 156 + 128 + 340 });
  });

  it('never asks for more than the window while the card keeps its reason', () => {
    for (const [w, h, safe] of [
      [390, 844, 34],
      [390, 618, 0],
      [375, 629, 0],
      [375, 667, 0],
      [1024, 768, 0],
      [1280, 545, 0],
      [1440, 900, 0],
      [2560, 1300, 0],
    ] as const)
      expect(deckLayout(w, h, safe).minHeight).toBe(h);
    expect(deckLayout(1280, 545, 0).ch).toBe(261);
    expect(shortCard(261).noReason).toBe(false);
    expect(shortCard(340)).toMatchObject({ noNote: true, noReason: false });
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
