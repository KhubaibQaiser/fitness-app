import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { designDoc } from './doc-tables';
import { GD_BEZIER } from './gd-motion';
import {
  GD_SHEET,
  gdSheetLayout,
  gdSheetMotion,
  gdSheetPhoneBox,
  gdSheetWaits,
} from './gd-sheet-spec';

const prototype = readFileSync(
  fileURLToPath(new URL('../../../../docs/revamp/design/clients/prototype.html', import.meta.url)),
  'utf8',
);

const doc = designDoc();
const has = (text: string) => expect(doc).toContain(text);

describe('the sheet against doc 9.6', () => {
  it('phone: 8 from the sides and 8 above the safe area, max width 504, radius 32, padding 24, waits 56 down', () => {
    has('`left:8px; right:8px; bottom: safe-area + 8px`, max width 504 centred');
    has('| Radius / padding | 32 / 24');
    has('`translateY(56px)`, opacity 0, hidden');
    expect(GD_SHEET.phone).toMatchObject({
      side: 8,
      bottom: 8,
      maxWidth: 504,
      padding: 24,
      waitsY: 56,
    });
    expect(GD_SHEET.radius).toBe(32);
    has('`100% - safe-area top - 32px`, scrolls');
    expect(GD_SHEET.phone.topClear).toBe(32);
  });
  it('desktop: right 24, top 24, bottom 24, 372 wide (300 from 1024 to 1279), padding 32, waits 40 across', () => {
    has('Right 24, top 24, bottom 24; width 372 (300 from 1024 to 1279)');
    has('`translateX(40px)`, opacity 0, hidden');
    expect(GD_SHEET.desktop).toMatchObject({
      edge: 24,
      width: 372,
      widthCompact: 300,
      padding: 32,
      waitsX: 40,
    });
  });
  it('picks its layout by width at the 1024 line', () => {
    expect([
      gdSheetLayout(390),
      gdSheetLayout(1023),
      gdSheetLayout(1024),
      gdSheetLayout(1279),
      gdSheetLayout(1280),
    ]).toEqual(['phone', 'phone', 'compact', 'compact', 'desktop']);
  });
  it('in: transform 400 ms on out, opacity 240 ms; out: 180 ms on the closing curve, opacity 180 ms', () => {
    has('`transform` 400 ms `cubic-bezier(.16,1,.3,1)`, opacity 240 ms');
    has('`transform` 180 ms `cubic-bezier(.5,0,.9,.4)`; opacity 180 ms');
    expect(gdSheetMotion(true, false)).toEqual({
      transformMs: 400,
      opacityMs: 240,
      bezier: GD_BEZIER.out,
      moves: true,
    });
    expect(gdSheetMotion(false, false)).toEqual({
      transformMs: 180,
      opacityMs: 180,
      bezier: GD_BEZIER.scriptIn,
      moves: true,
    });
  });
  it('reduced motion: opacity only, 120 ms, no travel', () => {
    expect(gdSheetMotion(true, true)).toMatchObject({ opacityMs: 120, moves: false });
    expect(gdSheetMotion(false, true)).toMatchObject({ opacityMs: 120, moves: false });
  });
  it('scrim over 240 ms at z 50 (sheet 51); focus moves in 60 ms after opening', () => {
    has('Scrim: `scrim` colour, z-index 50 (sheet 51), opacity over 240 ms');
    has('Focus moves in 60 ms after opening');
    expect([
      GD_SHEET.scrim.zIndex,
      GD_SHEET.zIndex,
      GD_SHEET.scrim.ms,
      GD_SHEET.focusDelayMs,
    ]).toEqual([50, 51, 240, 60]);
  });
  it('inside: title, hint and fields 16 apart; two buttons 8 apart, 24 below', () => {
    has('fields 16 apart');
    has('Two buttons, 8 apart, 24 below the last field');
    expect(GD_SHEET.inside).toEqual({ fieldGap: 16, buttonGap: 8, buttonsTop: 24 });
  });
  it('the hint sits 4 px under the title (the prototype: `.sheet .hint{margin-top:4px}`)', () => {
    expect(prototype).toContain('.sheet .hint{margin-top:4px;');
    expect(GD_SHEET.hintGap).toBe(4);
  });
  it('the phone sheet clears the bottom safe area by 8 and is capped at the window less the top safe area less 32 (it scrolls)', () => {
    expect(gdSheetPhoneBox({ top: 47, bottom: 34 }, 844)).toEqual({ bottom: 42, maxHeight: 765 });
    expect(gdSheetPhoneBox({ top: 0, bottom: 0 }, 844)).toEqual({ bottom: 8, maxHeight: 812 });
    expect(() => gdSheetPhoneBox({ top: 0, bottom: 0 }, 20)).toThrow();
  });
  it('it waits where it comes from: 56 down on the phone; the panel 40 toward the edge it sits at, mirrored right to left', () => {
    expect(gdSheetWaits('phone', false)).toBe('translateY(56px)');
    expect(gdSheetWaits('phone', true)).toBe('translateY(56px)');
    expect(gdSheetWaits('desktop', false)).toBe('translateX(40px)');
    expect(gdSheetWaits('desktop', true)).toBe('translateX(-40px)');
    expect(gdSheetWaits('compact', true)).toBe('translateX(-40px)');
  });
});
