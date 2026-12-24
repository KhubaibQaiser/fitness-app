import { describe, expect, it, vi } from 'vitest';
import { GD_LIST, gdPlateHeight } from '@gymos/ui';
import {
  clientsLayout,
  clientsListTop,
  clientsPaneBox,
  clientsResetTop,
  clientsScrollFor,
  clientsScrubStrip,
  clientsTitleHeight,
  clientsTrayBox,
} from './clients-layout';

// The real breakpoints (shared design.md 2), without the kit's React Native parts.
vi.mock('@gymos/ui', () => ({
  GD_LIST: { tray: { padY: 8, gapBelowPlate: 12 } },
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
  it('phone: the first row is 164 below the column top: title, plate, the 12 px gap (B12), 8', () => {
    expect(clientsListTop(phone)).toBe(164);
    expect(clientsListTop(tablet)).toBe(164);
  });
  it("desktop: the tray has its own scroller, so the first row is the tray's 8 px padding down", () => {
    expect(clientsListTop(desktop)).toBe(8);
    expect(clientsListTop(clientsLayout(1100, 760, 0, 0))).toBe(8);
  });
  it('a row in view does not scroll the list', () => {
    expect(clientsScrollFor(3, phone, 200, 832)).toBeNull();
    expect(clientsScrollFor(3, desktop, 100, 744)).toBeNull();
  });
  it('phone: a row above keeps the plate height + 16 over it', () => {
    // Row 0 at 164: 164 - 92 - 16.
    expect(clientsScrollFor(0, phone, 400, 832)).toBe(56);
  });
  it("desktop: a row above keeps the tray's 8 px padding over it, so the first row rests at 0", () => {
    expect(clientsScrollFor(0, desktop, 400, 744)).toBe(0);
    // Row 5 at 8 + 5 x 56 = 288.
    expect(clientsScrollFor(5, desktop, 400, 744)).toBe(280);
  });
  it("a row below stops the tray's 8 px padding above the box's bottom on desktop, the list padding + 8 on the phone", () => {
    // Desktop row 20: 8 + 20 x 56 + 56 = 1184 bottom; 1184 + 8 - 744.
    expect(clientsScrollFor(20, desktop, 0, 744)).toBe(448);
    // Phone row 20: 164 + 20 x 68 + 68 = 1592; 1592 + 104 - 832.
    expect(clientsScrollFor(20, phone, 0, 832)).toBe(864);
  });
});

describe("the tray's own box on desktop (ruled: as Today's rail, the title and plate stay)", () => {
  it('1440x1000: 180 down the column (76 + 92 + the 12 px gap, B12), 772 tall, 24 clear of the window bottom', () => {
    expect(clientsTrayBox(clientsLayout(1440, 1000, 0, 0))).toEqual({ top: 180, height: 772 });
  });
  it('1920x1080, 1280x800 and compact 1024x768', () => {
    expect(clientsTrayBox(clientsLayout(1920, 1080, 0, 0))).toEqual({ top: 180, height: 852 });
    expect(clientsTrayBox(clientsLayout(1280, 800, 0, 0))).toEqual({ top: 180, height: 572 });
    expect(clientsTrayBox(clientsLayout(1024, 768, 0, 0))).toEqual({ top: 180, height: 540 });
  });
  it('a very short window never gives a negative box', () => {
    expect(clientsTrayBox(clientsLayout(1440, 200, 0, 0))).toEqual({ top: 180, height: 0 });
  });
  it('under 1024 there is no box: the column scrolls', () => {
    expect(clientsTrayBox(clientsLayout(390, 844, 0, 0))).toBeNull();
    expect(clientsTrayBox(clientsLayout(1023, 900, 0, 0))).toBeNull();
  });
  it("the scrubber's strip is the box less 16 at each end; the phone keeps the shared strip", () => {
    expect(clientsScrubStrip(clientsLayout(1440, 1000, 0, 0))).toEqual({ top: 196, height: 740 });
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

describe("clientsPaneBox (the client page's box beside the column, its stylesheet's DESKTOP)", () => {
  it('1440x1000: 636 from the start, 100 down, 772 wide (32 from the window), 24 clear of the bottom', () => {
    expect(clientsPaneBox(clientsLayout(1440, 1000, 0, 0), 1440, 1000)).toEqual({
      top: 100,
      start: 636,
      width: 772,
      height: 876,
    });
  });
  it('1920x1080: at most 900 wide', () => {
    expect(clientsPaneBox(clientsLayout(1920, 1080, 0, 0), 1920, 1080)?.width).toBe(900);
  });
  it('1100x760 (compact): 576 from the start, 24 gaps', () => {
    expect(clientsPaneBox(clientsLayout(1100, 760, 0, 0), 1100, 760)).toEqual({
      top: 100,
      start: 576,
      width: 500,
      height: 636,
    });
  });
  it('the phone has no box beside the column', () => {
    expect(clientsPaneBox(clientsLayout(390, 844, 0, 0), 390, 844)).toBeNull();
  });
});

describe('the gap between the plate and the tray (B12, shared 9.16: the tray token)', () => {
  it('the tray sits that gap below the plate on the phone and on desktop', () => {
    const plateBottom = (l: ReturnType<typeof clientsLayout>) => l.titleHeight + gdPlateHeight();
    const phone = clientsLayout(390, 844, 0, 0);
    const desktop = clientsLayout(1440, 1000, 0, 0);
    expect(clientsListTop(phone) - GD_LIST.tray.padY - plateBottom(phone)).toBe(
      GD_LIST.tray.gapBelowPlate,
    );
    expect((clientsTrayBox(desktop)?.top ?? 0) - plateBottom(desktop)).toBe(
      GD_LIST.tray.gapBelowPlate,
    );
  });
});

describe('the offline line above the plate, on the phone', () => {
  it('moves the list and the place a new result set starts down by its height', () => {
    const l = clientsLayout(390, 844, 0, 0);
    const offline = { ...l, offlineHeight: 36 };
    expect(clientsListTop(offline)).toBe(clientsListTop(l) + 36);
    expect(clientsResetTop(offline)).toBe(clientsResetTop(l) + 36);
  });
});
