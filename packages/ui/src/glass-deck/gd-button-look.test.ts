import { describe, expect, it } from 'vitest';
import { designDoc } from './doc-tables';
import { gdButtonLook } from './gd-button-look';
import { gdDockEntranceFrom, gdDockPlace } from './gd-dock-place';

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

describe("Today's hero button (today.html .hero-go)", () => {
  it('is 48 high, padded 20, on far glass, with the arrow', () => {
    expect(gdButtonLook('hero')).toMatchObject({
      height: 48,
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
  it('desktop: 84 by 296, 28 from the edge, 16 from 1024 to 1279', () => {
    expect(gdDockPlace(1440, 0)).toEqual({ layout: 'desktop', width: 84, height: 296, start: 28 });
    expect(gdDockPlace(1024, 0)).toMatchObject({ start: 16 });
    expect(gdDockPlace(1279, 0)).toMatchObject({ start: 16 });
    expect(gdDockPlace(1280, 0)).toMatchObject({ start: 28 });
  });
  it('enters from 24 below on the phone, 24 to the left on desktop', () => {
    expect(gdDockEntranceFrom('phone')).toEqual({ x: 0, y: 24 });
    expect(gdDockEntranceFrom('desktop')).toEqual({ x: -24, y: 0 });
  });
});
