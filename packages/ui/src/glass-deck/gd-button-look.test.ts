import { describe, expect, it } from 'vitest';
import { designDoc } from './doc-tables';
import { gdButtonLook } from './gd-button-look';
import { gdDockEntranceFrom, gdDockPlace } from './gd-dock-place';
import { GD_PRESS_SCALE } from './gd-motion';

describe('gdButtonLook against doc 9.2', () => {
  it('the primary shadow is the doc string', () => {
    const shadow = gdButtonLook('primary').shadow;
    expect(shadow).toBe('0 1px 0 rgba(255,255,255,.3) inset, 0 8px 20px -8px rgba(0,0,0,.45)');
    expect(designDoc()).toContain(String(shadow));
  });
  it('action, quiet and cancel are 56 high with radius 16, gap 8, no side padding', () => {
    for (const kind of ['action', 'quiet', 'cancel'] as const) {
      expect(gdButtonLook(kind)).toMatchObject({
        height: 56,
        radius: 16,
        gap: 8,
        padX: 0,
        heavy: false,
      });
    }
  });
  it('which ground each wears', () => {
    expect(
      ['action', 'quiet', 'cancel', 'primary', 'btn2'].map((k) => gdButtonLook(k as never).ground),
    ).toEqual(['none', 'far', 'field', 'lens', 'lens']);
  });
  it('the primary has the arrow and weight 650; btn2 is 48 min high with padding 24', () => {
    expect(gdButtonLook('primary')).toMatchObject({ arrow: true, heavy: true });
    expect(gdButtonLook('btn2')).toMatchObject({
      height: 48,
      heightIsMin: true,
      padX: 24,
      heavy: true,
      arrow: false,
    });
  });
  it('the phone Today row is 46 high, radius 14, 15 px type', () => {
    expect(gdButtonLook('quiet', true)).toMatchObject({
      height: 46,
      radius: 14,
      role: 'buttonTodayRow',
    });
  });
});

describe('the header primary (the built "New client", build log 2026-12-10 fix round 4)', () => {
  it('is the lens primary in a 40 px box: radius 14, 10 before the icon, 14 after the words, gap 6', () => {
    expect(gdButtonLook('header')).toEqual({
      height: 40,
      heightIsMin: false,
      radius: 14,
      padX: 14,
      padStart: 10,
      gap: 6,
      role: 'button',
      type: { size: 14, line: 20 },
      heavy: false,
      ground: 'lens',
      arrow: false,
      shadow: undefined,
      iconUse: 'headerPlus',
    });
  });
  it("every other kind keeps the 20 px icon, even side padding and its role's type", () => {
    for (const kind of ['action', 'quiet', 'cancel', 'primary', 'btn2', 'hero'] as const) {
      expect(gdButtonLook(kind)).toMatchObject({ iconUse: 'default', type: undefined });
      expect(gdButtonLook(kind).padStart).toBeUndefined();
    }
  });
});

describe("the 404's quiet button (inbox design.md 5.12, the prototype's .btnq)", () => {
  it("is btn2's box on far glass at weight 500: 48 min high, padding 24, radius 16, no arrow", () => {
    expect(gdButtonLook('btnq')).toMatchObject({
      ground: 'far',
      height: 48,
      heightIsMin: true,
      padX: 24,
      radius: 16,
      heavy: false,
      arrow: false,
      role: 'button',
    });
  });
});

describe("Today's hero button (today.html .hero-go)", () => {
  // Both drawings write `.hero-go{height:48px}` before `.act{height:56px}`, which has the same weight and
  // so wins: the button they draw is 56 tall (measured 165.3 x 56), and the hero is centred with it.
  it('is 56 high as drawn, padded 20, on far glass, with the arrow', () => {
    expect(gdButtonLook('hero')).toMatchObject({
      height: 56,
      padX: 20,
      ground: 'far',
      arrow: true,
    });
  });
});

describe('gdDockPlace against doc 9.3', () => {
  it('phone: 358 wide at 390, 12 above the safe area', () => {
    expect(gdDockPlace(390, 34)).toEqual({ layout: 'phone', width: 358, height: 64, bottom: 46 });
  });
  it('phone: never wider than 360', () => {
    expect(gdDockPlace(700, 0)).toMatchObject({ width: 360 });
  });
  it('from 1024 it is the sidebar (9.33): 216 wide, 16 from the left, top and bottom', () => {
    expect(designDoc()).toContain('`position: absolute; left: 16px; top: 16px; bottom: 16px`');
    expect(gdDockPlace(1024, 0)).toEqual({ layout: 'sidebar', width: 216, inset: 16 });
    expect(gdDockPlace(1920, 34)).toEqual({ layout: 'sidebar', width: 216, inset: 16 });
    expect(gdDockPlace(1023, 0).layout).toBe('phone');
  });
  it('fades and scales in where it rests on the phone, slides from 24 to the left as the sidebar', () => {
    expect(gdDockEntranceFrom('phone')).toEqual({ x: 0, y: 0, scale: GD_PRESS_SCALE });
    expect(gdDockEntranceFrom('sidebar')).toEqual({ x: -24, y: 0, scale: 1 });
  });
  it('the phone dock never starts below its rest, so it never enters the strip Safari samples (ADR-0025 ruling 8)', () => {
    const { y, scale } = gdDockEntranceFrom('phone');
    const { height } = gdDockPlace(390, 34) as { height: number };
    // The lowest its bottom edge reaches: the offset plus half the height a scale above 1 would add.
    expect(y + (height * Math.max(0, scale - 1)) / 2).toBeLessThanOrEqual(0);
  });
});
