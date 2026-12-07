import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { designDoc } from './doc-tables';
import { GD_BUTTON, GD_DOCK, GD_EMPTY_NOTE, GD_SEGMENTED, GD_SKELETON } from './gd-controls-spec';
import { GD_ICON_USES } from './gd-icon-strokes';
import { activeKey, thumbPlace } from './gd-thumb-maths';
import { GD_TYPE_ROLES } from './type-roles';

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
  it('the dock: radius 26 / 22 on the phone, 28 / 24 on desktop, buttons 56 and 72', () => {
    has('| Radius / thumb | 26 / 22 ');
    has('| 28 / 24 ');
    const [p, d] = [GD_SEGMENTED.dockPhone, GD_SEGMENTED.dockDesktop];
    expect([p.trackRadius, p.thumbRadius, d.trackRadius, d.thumbRadius]).toEqual([26, 22, 28, 24]);
    has('`min-height:56px`, 12 px label, 22 px icon');
    has('`min-height:72px`, not flexed, radius 24');
    expect([p.buttonMinHeight, d.buttonMinHeight, d.buttonRadius]).toEqual([56, 72, 24]);
    expect([p.direction, d.direction]).toEqual(['row', 'column']);
    // today.html `.dock button{padding:0}`: the dock's buttons have no side padding.
    expect([p.buttonPadX, d.buttonPadX]).toEqual([0, 0]);
    expect(GD_ICON_USES.dock.size).toBe(22);
  });
  it('the dock: place, size, stacking, clearance and entrance', () => {
    has('`width: min(360px, 100% - 32px)`; measured 358 by 64');
    has('`bottom: safe-area + 12px`');
    has('Left edge 28 px (16 px from 1024 to 1279)');
    has('Width 84; measured 84 by 296');
    has('The phone screen keeps `84px` plus the bottom safe area clear');
    has('120 ms after the screen');
    has('`translate(-50%, 24px)`');
    expect(GD_DOCK).toMatchObject({
      phone: { maxWidth: 360, sideMargin: 16, aboveSafeArea: 12, height: 64 },
      desktop: { width: 84, edge: 28, edgeCompact: 16, height: 296 },
      zIndex: 20,
      clearBelowPhone: 84,
      entranceDelayMs: 120,
      entranceOffsetPx: 24,
    });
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
  it('the dock is mid glass in the g1 tint; the rest far; only the phone tabs are flat', () => {
    has('it is `g1` tint with mid glass');
    expect(Object.entries(GD_SEGMENTED).map(([k, v]) => [k, v.depth, v.tint, v.flat])).toEqual([
      ['full', 'far', undefined, false],
      ['switch', 'far', undefined, false],
      ['phoneQuiet', 'far', undefined, true],
      ['dockPhone', 'mid', 'g1', false],
      ['dockDesktop', 'mid', 'g1', false],
    ]);
  });

  describe('the light and dark switch (auth 5.6, O201)', () => {
    it('is the full control with a label of 14 px and line height 1 at every width, as the prototype\u2019s `.seg button`', () => {
      const css = readFileSync(
        new URL('../../../../docs/revamp/design/auth/prototype.html', import.meta.url),
        'utf8',
      );
      const rule = /\.seg button\{[^}]*\}/.exec(css)?.[0] ?? '';
      expect(rule).toContain('font-size:14px');
      expect(rule).toContain('line-height:1;');
      // Its only 13 px rule for a segmented button at 1024 to 1279 is Today's chips.
      expect(css).toContain('.chips button{font-size:13px');
      for (const bp of ['phone', 'compact', 'desktop'] as const)
        expect(GD_TYPE_ROLES.switchLabel.metric[bp]).toEqual({ size: 14, line: 14 });
      expect({ ...GD_SEGMENTED.switch, role: 'segmentedLabel' }).toEqual(GD_SEGMENTED.full);
    });
  });
});
