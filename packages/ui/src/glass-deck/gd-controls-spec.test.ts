import { describe, expect, it } from 'vitest';
import { designDoc } from './doc-tables';
import {
  GD_BUTTON,
  GD_DOCK,
  GD_DOCK_BADGE,
  GD_EMPTY_NOTE,
  GD_ICON_BUTTON,
  GD_SEGMENTED,
  GD_SHELL,
  GD_SIDEBAR_TOGGLE_TARGET,
  GD_SKELETON,
  GD_STATUS_BAR_GAP,
  gdContentStart,
  gdDockBadge,
  gdDockBadgeRose,
  gdInboxName,
  gdShellGutter,
  gdSidebarTogglePlace,
} from './gd-controls-spec';
import { GD_ICON_USES } from './gd-icon-strokes';
import { activeKey, thumbPlace } from './gd-thumb-maths';
import { glassDeckVars } from './web-vars';

const doc = designDoc();
const has = (text: string) => expect(doc).toContain(text);

describe('segmented control against doc 9.1 and 9.3', () => {
  const full = GD_SEGMENTED.full;
  it('full: radius 22, padding 4, buttons 44 high, radius 18, padding 0 14, gap 6', () => {
    has('radius 22, padding 4');
    has('`min-height:44px`, padding `0 14px`, radius 18, gap 6');
    expect([full.trackRadius, full.padding, full.buttonMinHeight, full.buttonRadius]).toEqual([
      22, 4, 44, 18,
    ]);
    expect([full.buttonPadX, full.gap]).toEqual([14, 6]);
  });
  it('the exceptions line: 4 / 14 / 6, quiet tabs 3 and 6', () => {
    has('segmented controls use 4 px padding, 14 px side padding and a 6 px gap');
    has('the phone filter tabs 3 px padding and 6 px side padding');
    expect([GD_SEGMENTED.phoneQuiet.padding, GD_SEGMENTED.phoneQuiet.buttonPadX]).toEqual([3, 6]);
  });
  it('the phone dock: radius 26 / 22, buttons 56 high with no side padding, a row', () => {
    has('| Radius / thumb | 26 / 22 ');
    has('`min-height:56px`, 12 px label, 22 px icon');
    const p = GD_SEGMENTED.dockPhone;
    expect([p.trackRadius, p.thumbRadius, p.buttonMinHeight, p.buttonPadX]).toEqual([
      26, 22, 56, 0,
    ]);
    expect([p.direction, p.buttonAlign, p.trackGap, p.lastAtFoot]).toEqual([
      'row',
      'stacked',
      0,
      false,
    ]);
    expect(GD_ICON_USES.dock.size).toBe(22);
  });
  it('the sidebar (9.33): radius 28 / 16, padding 84 12 12, gap 4, rows 48 high with words', () => {
    has('| Radius / thumb     | 28 / 16 ');
    has('Padding `84px 12px 12px`; gap 4; `flex-direction: column; justify-content: flex-start`');
    has(
      '`flex: none`, a row, `justify-content: flex-start`, gap 12, `min-height: 48px`, padding `0 14px`, radius 16; measured 192 × 48',
    );
    has('15 px `f-ui`, line height 1, weight 500 `ink-2`');
    has('The last item, pushed to the foot (`margin-top: auto`)');
    const d = GD_SEGMENTED.sidebar;
    expect([d.trackRadius, d.thumbRadius, d.buttonRadius]).toEqual([28, 16, 16]);
    expect([d.padding, d.padTop, d.trackGap]).toEqual([12, 84, 4]);
    expect([d.buttonMinHeight, d.buttonPadX, d.gap, d.labelSize]).toEqual([48, 14, 12, 15]);
    expect([d.direction, d.buttonAlign, d.lastAtFoot]).toEqual(['column', 'row', true]);
  });
  it('the dock and the sidebar: place, size, stacking, clearance and entrance', () => {
    has(
      '`width: min(360px, 100% - 32px)` (unchanged by the fifth item); measured 358 by 64 at 390 wide',
    );
    has('`bottom: safe-area + 12px`');
    has('`position: absolute; left: 16px; top: 16px; bottom: 16px`; measured 16, 16 at every size');
    has("216 wide; the window's height minus 32");
    has('`position: absolute; left: 42px; top: 44px` of the window');
    has("20 (the dock's); the brand 21");
    has('The phone screen keeps `84px` plus the bottom safe area clear');
    has('120 ms after the screen');
    has('`translate(-50%, 24px)`');
    has('each come in from `translateX(-24px)` and opacity 0 to rest');
    expect(GD_DOCK).toEqual({
      phone: { maxWidth: 360, sideMargin: 16, aboveSafeArea: 12, height: 64 },
      sidebar: {
        width: 216,
        compactWidth: 64,
        inset: 16,
        brand: { start: 42, top: 44, zIndex: 21 },
      },
      zIndex: 20,
      clearBelowPhone: 84,
      entranceDelayMs: 120,
      entranceOffsetPx: 24,
    });
  });
  it('the shell (9.33): content starts at 248, 16 from the right edge, under a 76 px header', () => {
    has("The page's padding from 1024 px: `24px 16px 24px 248px`");
    has('`padding: 0; min-height: 76px; align-items: flex-start`');
    has('The gutter between content columns is 16 px from 1024 to 1439 and 24 px from 1440');
    expect(GD_SHELL).toEqual({
      pad: { top: 24, end: 16, bottom: 24, start: 248 },
      headerHeight: 76,
      gutter: 16,
      gutterWide: 24,
      wideMinPx: 1440,
    });
    expect(gdShellGutter(1439)).toBe(16);
    expect(gdShellGutter(1440)).toBe(24);
  });
  it("the Inbox count (9.3): 18 high, at least 18 wide, 13 from the icon's left and 6 above its top", () => {
    has(
      'height 18, at least 18 wide, padding `0 5px`, radius 9, `lens` fill, `on-lens` text, 650 11/18 `f-ui`, centred',
    );
    has("13 px from the icon's left and 6 px above its top");
    has('scale .4 to 1 over 390 ms on the control spring curve');
    has('scale 1.16 at 35% over 420 ms');
    has('Reduced motion: no pop, no roll, a 120 ms fade');
    expect(GD_DOCK_BADGE).toEqual({
      height: 18,
      minWidth: 18,
      padX: 5,
      radius: 9,
      fontSize: 11,
      lineHeight: 18,
      weight: 650,
      onIcon: { start: 13, top: -6 },
      scaleFrom: 0.4,
      pop: { scale: 1.16, at: 0.35, ms: 420 },
    });
  });
  it('the count reads the number, "99+" above 99, nothing at 0 or before the pulse answers', () => {
    has('Words: the number; above 99, "99+". At 0, no badge.');
    expect([0, 1, 99, 100, 1200].map(gdDockBadge)).toEqual([null, '1', '99', '99+', '99+']);
    expect(gdDockBadge(undefined)).toBeNull();
  });
  it('the count pops when its number rises, never when it arrives, falls or stays', () => {
    has('When the number rises it pops');
    expect(gdDockBadgeRose('3', '4')).toBe(true);
    expect(gdDockBadgeRose('99', '99+')).toBe(true);
    expect(gdDockBadgeRose('9', '10')).toBe(true);
    expect(gdDockBadgeRose('4', '3')).toBe(false);
    expect(gdDockBadgeRose('99+', '99')).toBe(false);
    expect(gdDockBadgeRose('99+', '99+')).toBe(false);
    expect(gdDockBadgeRose(null, '3')).toBe(false);
    expect(gdDockBadgeRose('3', null)).toBe(false);
  });
  it('the Inbox item is named with its count', () => {
    has('"Inbox", "Inbox, {N} unread", or "Inbox, more than 99 unread"');
    expect([undefined, 0, 3, 99, 100].map(gdInboxName)).toEqual([
      'Inbox',
      'Inbox',
      'Inbox, 3 unread',
      'Inbox, 99 unread',
      'Inbox, more than 99 unread',
    ]);
  });
});

describe('thumbPlace', () => {
  const box = { x: 10, y: 4, width: 78, height: 44 };
  it('stands on the active button', () => {
    expect(thumbPlace(box, 320, false)).toEqual({ ...box, opacity: 1 });
  });
  it('right to left: measured from the right edge, as a negative offset', () => {
    expect(thumbPlace(box, 320, true)).toEqual({ ...box, x: -(320 - 10 - 78), opacity: 1 });
  });
  it('hides when nothing is active', () => {
    expect(thumbPlace(null, 320, false).opacity).toBe(0);
  });
  it('the active key is the value only when it is an item', () => {
    expect(activeKey(['a', 'b'], 'b')).toBe('b');
    expect(activeKey(['a', 'b'], 'c')).toBeNull();
    expect(activeKey(['a', 'b'], null)).toBeNull();
  });
});

describe('buttons against doc 9.2', () => {
  it('action: height 56, radius 16, gap 8, disabled .4', () => {
    has('Height 56, radius 16, flex centred, gap 8, weight 500. Disabled: opacity .4');
    expect([GD_BUTTON.actHeight, GD_BUTTON.actRadius, GD_BUTTON.actGap]).toEqual([56, 16, 8]);
    expect(GD_BUTTON.disabledOpacity).toBe(0.4);
  });
  it('primary: its two shadow layers and the 3 px arrow', () => {
    has('it moves 3 px right over 240 ms `cubic-bezier(.16,1,.3,1)`');
    expect(GD_BUTTON.primaryShadow).toBe(
      '0 1px 0 rgba(255,255,255,.3) inset, 0 8px 20px -8px rgba(0,0,0,.45)',
    );
    expect(GD_BUTTON.arrowHoverPx).toBe(3);
  });
  it('btn2: 48 high, padding 0 24, radius 16', () => {
    has('`min-height:48px`, padding `0 24px`, radius 16');
    expect(GD_BUTTON.btn2).toEqual({ minHeight: 48, padX: 24, radius: 16 });
  });
  it('the phone Today row is 46 high with radius 14 (today.html .actions .act)', () => {
    expect([GD_BUTTON.todayRowHeight, GD_BUTTON.todayRowRadius]).toEqual([46, 14]);
  });
});

describe('empty note and skeleton against doc 9.7 and 9.8', () => {
  it('empty note', () => {
    has('padding 24 (32 on desktop)');
    has(
      'A 56 px round far-glass disc holding a 24 px icon in `ink` (stroke 1.75), 16 above the title',
    );
    has('4 below the title');
    has('20 below the line');
    has('`max-width: 30ch`');
    has('scale from .96 to 1');
    expect(GD_EMPTY_NOTE).toMatchObject({
      padding: { phone: 24, desktop: 32 },
      discSize: 56,
      discToTitle: 16,
      titleToLine: 4,
      lineToButton: 20,
      lineMaxChars: 30,
      scaleFrom: 0.96,
    });
    expect(GD_ICON_USES.noteDisc).toEqual({ size: 24, stroke: 1.75 });
  });
  it('skeleton', () => {
    has('Blocks: `field` fill, radius 8.');
    has('Breath: opacity to .35 and back, 1.3 s `ease-in-out`');
    has('sit at opacity .4 with no pointer events');
    expect(GD_SKELETON).toMatchObject({
      radius: 8,
      breathOpacity: 0.35,
      breathMs: 1300,
      loadingControlOpacity: 0.4,
    });
  });
});

describe('segmented glass', () => {
  it('the dock is mid glass in the g1 tint; the chips have none; the rest far; only the phone tabs are flat', () => {
    has('it is `g1` tint with mid glass');
    expect(Object.entries(GD_SEGMENTED).map(([k, v]) => [k, v.depth, v.tint, v.flat])).toEqual([
      ['full', 'far', undefined, false],
      ['phoneQuiet', 'far', undefined, true],
      ['dockPhone', 'mid', 'g1', false],
      ['sidebar', 'mid', 'g1', false],
      ['chips', 'none', undefined, false],
      ['plate', 'far', undefined, true],
      ['section', 'none', undefined, false],
      ['sectionWide', 'none', undefined, false],
      ['range', 'none', undefined, false],
    ]);
  });
  it('Tools: the plate is far glass with no drop shadow (5.2); the section control is the field track (9.23)', () => {
    expect(GD_SEGMENTED.plate).toMatchObject({
      padding: 4,
      trackRadius: 24,
      thumbRadius: 20,
      buttonMinHeight: 44,
    });
    expect(GD_SEGMENTED.section).toMatchObject({
      padding: 3,
      trackRadius: 17,
      thumbRadius: 14,
      buttonMinHeight: 34,
      buttonPadX: 12,
      hitSlopY: 5,
      fill: 'field',
    });
    // From 1024 on the client page (9.23): padding 4, radius 22 and 18, 40 tall, `0 18px`, 14 px, 2 px overhang.
    expect(GD_SEGMENTED.sectionWide).toMatchObject({
      padding: 4,
      trackRadius: 22,
      thumbRadius: 18,
      buttonMinHeight: 40,
      buttonPadX: 18,
      labelSize: 14,
      hitSlopY: 2,
      fill: 'field',
    });
    // The client page chart's range (9.18): padding 2, radius 12 and 10, 24 tall, `0 10px`, 12 px, 10 px overhang.
    expect(GD_SEGMENTED.range).toMatchObject({
      padding: 2,
      trackRadius: 12,
      thumbRadius: 10,
      buttonMinHeight: 24,
      buttonPadX: 10,
      labelSize: 12,
      hitSlopY: 10,
      fill: 'field',
    });
  });
});

describe('the round icon button', () => {
  it('has a touch target of 44, never smaller', () => {
    expect(GD_ICON_BUTTON.target).toBe(44);
  });
});

describe('the content start beside the sidebar (9.33)', () => {
  it('is 248 beside the full sidebar and 96 beside the compact one', () => {
    expect([gdContentStart(false), gdContentStart(true)]).toEqual([248, 96]);
  });
});

describe('the sidebar toggle sits inside the sidebar, never on its edge (9.33)', () => {
  const { inset, width, compactWidth, brand } = GD_DOCK.sidebar;
  it.each([
    [false, width],
    [true, compactWidth],
  ])('compact=%s: the whole target is within the sidebar', (compact, w) => {
    const { start, top } = gdSidebarTogglePlace(compact);
    expect(start).toBeGreaterThanOrEqual(inset);
    expect(start + GD_SIDEBAR_TOGGLE_TARGET).toBeLessThanOrEqual(inset + w);
    expect(top).toBeGreaterThanOrEqual(inset);
  });
  it('opens beside the brand, not over it, and is centred in the icon column when compact', () => {
    expect(gdSidebarTogglePlace(false).start).toBeGreaterThan(brand.start + 90);
    expect(gdSidebarTogglePlace(true).start * 2 + GD_SIDEBAR_TOGGLE_TARGET).toBe(
      inset * 2 + compactWidth,
    );
  });
});

describe('the phone header top clearance (shared 11)', () => {
  it('is the top safe area plus 16, published once as --gd-top-clear in both themes', () => {
    expect(GD_STATUS_BAR_GAP).toBe(18);
    for (const mode of ['light', 'dark'] as const)
      expect(glassDeckVars(mode)['--gd-top-clear']).toBe(
        'calc(env(safe-area-inset-top,0px) + 18px)',
      );
  });
});
