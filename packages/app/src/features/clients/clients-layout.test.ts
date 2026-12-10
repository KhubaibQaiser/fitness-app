import { describe, expect, it, vi } from 'vitest';
import {
  clientsCardHeight,
  clientsLayout,
  clientsListTop,
  clientsResetTop,
  clientsScrollFor,
  clientsScrubStrip,
  clientsStage,
  clientsTitleHeight,
  clientsTrayBox,
} from './clients-layout';

// The real breakpoints (shared design.md 2), without the kit's React Native parts.
vi.mock('@gymos/ui', () => ({
  GD_LIST: { tray: { padY: 8 } },
  gdPlateHeight: () => 92,
  gdRowHeight: (l: string) => (l === 'phone' ? 68 : 56),
  GD_SHELL: { pad: { top: 24, end: 16, bottom: 24, start: 248 }, headerHeight: 76 },
  gdBreakpoint: (w: number) => (w >= 1280 ? 'desktop' : w >= 1024 ? 'compact' : 'phone'),
}));

describe('clientsLayout (design.md 3.1 to 3.5)', () => {
  it('phone 390x844: column 16, 12, 358 x 832; title row 52; 96 under the list', () => {
    const l = clientsLayout(390, 844, 0, 0);
    expect(l).toMatchObject({ bp: 'phone', list: 'phone', top: 12, start: 16, width: 358 });
    expect(l.height).toBe(832);
    expect(l.titleHeight).toBe(52);
    expect(l.padBottom).toBe(96);
    expect(l.loadingRows).toBe(9);
  });
  it('phone: the safe areas move the column down and lift the list off the dock', () => {
    const l = clientsLayout(390, 844, 47, 34);
    expect(l.top).toBe(59);
    expect(l.padBottom).toBe(130);
  });
  it('768 to 1023: the phone layout, centred at 520 wide', () => {
    expect(clientsLayout(800, 900, 0, 0)).toMatchObject({ list: 'phone', start: 156, width: 488 });
    expect(clientsLayout(1440, 900, 0, 0).start).toBe(248);
    expect(clientsLayout(1440, 900, 0, 0, 96).start).toBe(96);
  });
  it('desktop 1440x1000, in the sidebar shell (shared 9.33): column 248, 24, 356 x 976; the 76 px header; 24 under the list', () => {
    const l = clientsLayout(1440, 1000, 0, 0);
    expect(l).toMatchObject({ bp: 'desktop', list: 'desktop', top: 24, start: 248, width: 356 });
    expect(l.height).toBe(976);
    expect(l.titleHeight).toBe(76);
    expect(l.padBottom).toBe(24);
    expect(l.loadingRows).toBe(12);
  });
  it('the server has no window (0 x 0): the column is never a negative height', () => {
    expect(clientsLayout(0, 0, 0, 0).height).toBe(0);
  });
  it('compact 1100x760: column 248, 24, 304 x 736', () => {
    expect(clientsLayout(1100, 760, 0, 0)).toMatchObject({
      bp: 'compact',
      list: 'desktop',
      start: 248,
      width: 304,
      height: 736,
    });
  });
});

describe('where the rows start and how an arrow key scrolls (design.md 3.1, 4)', () => {
  const phone = clientsLayout(390, 844, 0, 0);
  const tablet = clientsLayout(800, 900, 0, 0);
  const desktop = clientsLayout(1440, 1000, 0, 0);
  it('phone: the first row is 204 below the column top: title, plate, sort line, 8', () => {
    expect(clientsListTop(phone)).toBe(204);
    expect(clientsListTop(tablet)).toBe(204);
  });
  it("desktop: the tray has its own scroller, so the first row is the tray's 8 px padding down", () => {
    expect(clientsListTop(desktop)).toBe(8);
    expect(clientsListTop(clientsLayout(1100, 760, 0, 0))).toBe(8);
  });
  it('a row in view does not scroll the list', () => {
    expect(clientsScrollFor(3, phone, 300, 832)).toBeNull();
    expect(clientsScrollFor(3, desktop, 100, 744)).toBeNull();
  });
  it('phone: a row above keeps the plate height + 16 over it', () => {
    // Row 0 at 204: 204 - 92 - 16.
    expect(clientsScrollFor(0, phone, 400, 832)).toBe(96);
  });
  it("desktop: a row above keeps the tray's 8 px padding over it, so the first row rests at 0", () => {
    expect(clientsScrollFor(0, desktop, 400, 744)).toBe(0);
    // Row 5 at 8 + 5 x 56 = 288.
    expect(clientsScrollFor(5, desktop, 400, 744)).toBe(280);
  });
  it("a row below stops the tray's 8 px padding above the box's bottom on desktop, the list padding + 8 on the phone", () => {
    // Desktop row 20: 8 + 20 x 56 + 56 = 1184 bottom; 1184 + 8 - 744.
    expect(clientsScrollFor(20, desktop, 0, 744)).toBe(448);
    // Phone row 20: 204 + 20 x 68 + 68 = 1632; 1632 + 104 - 832.
    expect(clientsScrollFor(20, phone, 0, 832)).toBe(904);
  });
});

describe("the tray's own box on desktop (ruled: as Today's rail, the title, plate and order line stay)", () => {
  it('1440x1000: 220 down the column (76 + 92 + 52), 732 tall, 24 clear of the window bottom', () => {
    expect(clientsTrayBox(clientsLayout(1440, 1000, 0, 0))).toEqual({ top: 220, height: 732 });
  });
  it('1920x1080, 1280x800 and compact 1024x768', () => {
    expect(clientsTrayBox(clientsLayout(1920, 1080, 0, 0))).toEqual({ top: 220, height: 812 });
    expect(clientsTrayBox(clientsLayout(1280, 800, 0, 0))).toEqual({ top: 220, height: 532 });
    expect(clientsTrayBox(clientsLayout(1024, 768, 0, 0))).toEqual({ top: 220, height: 500 });
  });
  it('a very short window never gives a negative box', () => {
    expect(clientsTrayBox(clientsLayout(1440, 200, 0, 0))).toEqual({ top: 220, height: 0 });
  });
  it('under 1024 there is no box: the column scrolls', () => {
    expect(clientsTrayBox(clientsLayout(390, 844, 0, 0))).toBeNull();
    expect(clientsTrayBox(clientsLayout(1023, 900, 0, 0))).toBeNull();
  });
  it("the scrubber's strip is the box less 16 at each end; the phone keeps the shared strip", () => {
    expect(clientsScrubStrip(clientsLayout(1440, 1000, 0, 0))).toEqual({ top: 236, height: 700 });
    expect(clientsScrubStrip(clientsLayout(390, 844, 0, 0))).toBeNull();
  });
  it('a new result set starts at the top of the tray on desktop, under the pinned plate on the phone', () => {
    expect(clientsResetTop(clientsLayout(1440, 1000, 0, 0))).toBe(0);
    expect(clientsResetTop(clientsLayout(390, 844, 0, 0))).toBe(52);
  });
});

describe("clientsTitleHeight (5.1; the prototype's `.head`: min-height 48, 12 under it on the phone)", () => {
  it('phone: 52 with "New client" (40 + 12), and the 48 minimum when a first run hides it', () => {
    const l = clientsLayout(390, 844, 0, 0);
    expect(clientsTitleHeight(l, true)).toBe(52);
    expect(clientsTitleHeight(l, false)).toBe(48);
  });
  it('desktop: the 76 px header either way', () => {
    const l = clientsLayout(1440, 1000, 0, 0);
    expect(clientsTitleHeight(l, true)).toBe(76);
    expect(clientsTitleHeight(l, false)).toBe(76);
  });
});

describe('clientsStage (design.md 3.2, 3.3, in the sidebar shell)', () => {
  it('1440x1000: 32 right of the column, 32 from the window; a 440 card centred, level with the plate', () => {
    const stage = clientsStage(clientsLayout(1440, 1000, 0, 0), 1440);
    expect(stage).toEqual({
      start: 636,
      end: 32,
      width: 772,
      top: 100,
      cardWidth: 440,
      cardStart: 166,
      pad: 32,
    });
  });
  it('1024x768: 24 gaps, a 400 card with 24 padding', () => {
    const stage = clientsStage(clientsLayout(1024, 768, 0, 0), 1024);
    expect(stage).toMatchObject({
      start: 576,
      end: 24,
      width: 424,
      cardWidth: 400,
      cardStart: 12,
      pad: 24,
    });
  });
  it('the phone has no stage beside the column', () => {
    expect(clientsStage(clientsLayout(390, 844, 0, 0), 390)).toBeNull();
  });
  it('the card is as tall as its content, capped 128 above the stage bottom', () => {
    expect(clientsCardHeight(616, 1000, 100)).toBe(616);
    expect(clientsCardHeight(616, 768, 100)).toBe(540);
    expect(clientsCardHeight(616, 200, 100)).toBe(0);
  });
});
