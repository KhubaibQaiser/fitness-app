import { describe, expect, it } from 'vitest';
import {
  clampHour,
  GRAIN_TILE_PX,
  grainTilesPerSide,
  hourOfDay,
  POOL_DRAW_PX,
  poolColors,
  poolPlaces,
  poolRadiusPx,
  poolRgb,
  poolTransform,
  vignetteHeightPx,
} from './sky-maths';

describe('poolPlaces', () => {
  it('stands at the curve ends at 5 and 22 and at the top at 13.5', () => {
    const w = 390;
    const h = 844;
    const dawn = poolPlaces(5, w, h);
    expect(dawn.sun.x).toBeCloseTo(-0.12 * w);
    expect(dawn.sun.y).toBeCloseTo(0.46 * h);
    const dusk = poolPlaces(22, w, h);
    expect(dusk.sun.x).toBeCloseTo(1.12 * w);
    const noon = poolPlaces(13.5, w, h);
    expect(noon.sun.x).toBeCloseTo(0.5 * w);
    expect(noon.sun.y).toBeCloseTo(0.25 * 0.46 * h * 2 + 0.5 * 0.02 * h);
  });
  it('puts the cool pool opposite, at 92% of the height', () => {
    const { sun, cool } = poolPlaces(9, 1440, 1000);
    expect(cool.x).toBeCloseTo(1440 - sun.x);
    expect(cool.y).toBeCloseTo(920);
  });
  it('matches the prototype sum at 9.5 h (u = 4.5/17)', () => {
    const u = 4.5 / 17;
    const w = 390;
    const x = (1 - u) ** 2 * -0.12 * w + 2 * u * (1 - u) * 0.5 * w + u * u * 1.12 * w;
    expect(poolPlaces(9.5, w, 844).sun.x).toBeCloseTo(x);
  });
  it('clamps the hour to 5 to 22', () => {
    expect(clampHour(3)).toBe(5);
    expect(clampHour(23.5)).toBe(22);
    expect(poolPlaces(2, 100, 100)).toEqual(poolPlaces(5, 100, 100));
  });
});

describe('poolRgb', () => {
  it('is the key colour at each key hour', () => {
    expect(poolRgb(5)).toEqual({ sun: [255, 157, 108], cool: [58, 167, 184] });
    expect(poolRgb(13)).toEqual({ sun: [255, 210, 122], cool: [53, 201, 181] });
    expect(poolRgb(20)).toEqual({ sun: [255, 111, 60], cool: [29, 111, 147] });
    expect(poolRgb(22)).toEqual({ sun: [255, 111, 60], cool: [29, 111, 147] });
  });
  it('interpolates channel by channel and rounds, as the prototype does', () => {
    // 9 h is halfway from 5 to 13.
    expect(poolRgb(9)).toEqual({ sun: [255, 184, 115], cool: [56, 184, 183] });
  });
  it('rounds interpolated channels before mixing with white', () => {
    expect(poolColors(9, 'light').cool).toBe('rgb(126,209,208)');
  });
  it('mixes with white by lm per theme', () => {
    expect(poolColors(13, 'dark').sun).toBe('rgb(255,210,122)');
    expect(poolColors(13, 'light').sun).toBe('rgb(255,226,169)');
  });
});

describe('small rules', () => {
  it('reads minutes as a fraction of the hour', () => {
    expect(hourOfDay(new Date(2026, 11, 6, 7, 30))).toBe(7.5);
  });
  it('makes the vignette 320 px from 1024 px wide', () => {
    expect(vignetteHeightPx(1023)).toBe(260);
    expect(vignetteHeightPx(1024)).toBe(320);
  });
});

describe('grainTilesPerSide', () => {
  it('covers the long side in whole tiles, whichever way the phone is held', () => {
    expect(grainTilesPerSide(390, 844)).toBe(6);
    expect(grainTilesPerSide(844, 390)).toBe(6);
    expect(grainTilesPerSide(GRAIN_TILE_PX, GRAIN_TILE_PX)).toBe(1);
    expect(grainTilesPerSide(GRAIN_TILE_PX + 1, 1)).toBe(2);
  });
});

describe('poolTransform', () => {
  // Where a pool stood at drift progress 0 (and under reduced motion) before O237: a 2r square view at the
  // origin translated by (x - r, y - r); drawn small, its centre must be the same point and its width 2r.
  it.each([
    [390, 844],
    [1440, 1000],
  ])('puts the small pool where the full-size pool stood at %i x %i', (w, h) => {
    const radius = poolRadiusPx(w, h);
    for (const place of [poolPlaces(9, w, h).sun, poolPlaces(9, w, h).cool]) {
      const t = poolTransform(place.x, place.y, radius);
      expect(t.translateX + POOL_DRAW_PX / 2).toBeCloseTo(place.x - radius + radius);
      expect(t.translateY + POOL_DRAW_PX / 2).toBeCloseTo(place.y - radius + radius);
      expect(POOL_DRAW_PX * t.scale).toBeCloseTo(radius * 2);
    }
  });
});
