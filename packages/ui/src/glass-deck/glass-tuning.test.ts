import { describe, expect, it } from 'vitest';
import { glassDeckSpec } from './glass-spec';
import {
  GD_GLASS_TUNING,
  GLASS_BLUR,
  GLASS_BLUR_BASE,
  GLASS_IOS_BLUR_INTENSITY,
  GLASS_TINTS,
  GLASS_TINTS_BASE,
  tuneGlassBlur,
  tuneGlassTints,
} from './tuning';
import { glassDeckVars } from './web-vars';

const SCALED = ['g1', 'gd2', 'g2', 'g2f', 'thumb', 'field'] as const;
const alphaOf = (css: string) => Number(/,\s*([\d.]+)\)$/.exec(css)?.[1]);
const rgbOf = (css: string) => css.replace(/,\s*[\d.]+\)$/, '');

describe('the owner glass setting (O265)', () => {
  it('pins today numbers: opacity x0.50, blur x0.25, saturation x1.00', () => {
    expect(GD_GLASS_TUNING).toEqual({ opacity: 0.5, blur: 0.25, saturation: 1 });
  });

  it.each(['light', 'dark'] as const)(
    '%s: every scaled tint is the base alpha times opacity (3 places, at most 1); colour unchanged',
    (mode) => {
      for (const k of SCALED) {
        const base = GLASS_TINTS_BASE[mode][k];
        const want = Math.min(1, Number((alphaOf(base) * GD_GLASS_TUNING.opacity).toFixed(3)));
        expect(alphaOf(GLASS_TINTS[mode][k]), `${mode} ${k}`).toBe(want);
        expect(rgbOf(GLASS_TINTS[mode][k]), `${mode} ${k} colour`).toBe(rgbOf(base));
      }
    },
  );

  it('leaves the veil and the pinned bar as drawn (the tuner scales neither)', () => {
    for (const mode of ['light', 'dark'] as const) {
      expect(GLASS_TINTS[mode].veil).toBe(GLASS_TINTS_BASE[mode].veil);
      expect(GLASS_TINTS[mode].bar).toBe(GLASS_TINTS_BASE[mode].bar);
    }
  });

  it('keeps top glass at its approved strength (O549)', () => {
    expect(GLASS_TINTS.light.g3).toBe('rgba(255,255,255,.78)');
    expect(GLASS_TINTS.dark.g3).toBe('rgba(5,26,31,.8)');
    expect(glassDeckVars('light')['--gd-g3']).toBe('rgba(255,255,255,.78)');
    expect(glassDeckVars('dark')['--gd-g3']).toBe('rgba(5,26,31,.8)');
    expect(glassDeckSpec('near', 'light', 'glass').fill).toBe('rgba(255,255,255,.78)');
  });

  it('blur is the base radius times blur; saturation scales the part above 1', () => {
    expect(GLASS_BLUR.mid.px).toBe(5.5);
    expect(GLASS_BLUR.near.px).toBe(10);
    expect(GLASS_BLUR.mid.saturation).toBe(1.6);
    expect(GLASS_BLUR.near.saturation).toBe(1.7);
    expect(GLASS_BLUR_BASE).toEqual({
      mid: { px: 22, saturation: 1.6 },
      near: { px: 40, saturation: 1.7 },
    });
  });

  it('changing the three numbers changes every value (tuner maths at other settings)', () => {
    const t = { opacity: 1.5, blur: 2, saturation: 0.5 };
    const tints = tuneGlassTints(GLASS_TINTS_BASE, t);
    expect(tints.light.g3).toBe(GLASS_TINTS_BASE.light.g3);
    expect(tints.light.g2f).toBe('rgba(255,255,255,1)');
    expect(tints.dark.g1).toBe('rgba(4,24,28,1)'); // .72 * 1.5 = 1.08
    expect(tints.light.gd2).toBe('rgba(255,255,255,0.75)');
    expect(tints.light.veil).toBe(GLASS_TINTS_BASE.light.veil);
    const blur = tuneGlassBlur(GLASS_BLUR_BASE, t);
    expect(blur.mid).toEqual({ px: 44, saturation: 1.3 });
    expect(blur.near).toEqual({ px: 80, saturation: 1.35 });
    const same = tuneGlassTints(GLASS_TINTS_BASE, { opacity: 1, blur: 1, saturation: 1 });
    for (const mode of ['light', 'dark'] as const)
      for (const k of SCALED) {
        expect(alphaOf(same[mode][k]), `${mode} ${k}`).toBe(alphaOf(GLASS_TINTS_BASE[mode][k]));
        expect(rgbOf(same[mode][k])).toBe(rgbOf(GLASS_TINTS_BASE[mode][k]));
      }
  });

  it('the web variables, the surface spec and the Android radius all read the tuned values', () => {
    const v = glassDeckVars('dark');
    expect(v['--gd-blur-mid']).toBe('5.5px');
    expect(v['--gd-blur-near']).toBe('10px');
    expect(v['--gd-sat-mid']).toBe('1.6');
    expect(v['--gd-sat-near']).toBe('1.7');
    for (const k of SCALED) expect(v[`--gd-${k}`]).toBe(GLASS_TINTS.dark[k]);
    expect(glassDeckSpec('near', 'light', 'glass').blur).toEqual({ px: 10, saturation: 1.7 });
    expect(glassDeckSpec('mid', 'light', 'glass').fill).toBe('rgba(255,255,255,0.31)');
  });

  it('iOS blur intensity is the blur multiplier of full strength, at most 100', () => {
    expect(GLASS_IOS_BLUR_INTENSITY).toBe(25);
  });
});
