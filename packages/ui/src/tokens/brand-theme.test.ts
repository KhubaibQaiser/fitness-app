import { describe, expect, it } from 'vitest';
import { BRAND_KEYS, brandThemeKeys, deriveBrandTheme, withTenantBrand } from './brand-theme';
import { contrast, luminance } from './contrast';
import { primitiveColors, themes } from './floodlight.generated';

const MODES = ['light', 'dark'] as const;
const WHITE = primitiveColors.white;
const INK = themes.light.fgPrimary;

// tokens.md §2.4's sample tenants: label colour, policy and the light border flag from its table. (Its text-safe
// and wash hexes were computed on Option 1's neutrals, so they are checked here by ratio, not by value.)
const TENANTS = {
  pilot: { hex: '#1D4ED8', on: WHITE, policy: 'brand-actions', borderOnLight: false },
  rose: { hex: '#E11D48', on: null, policy: 'inverse-actions', borderOnLight: false },
  sunflower: { hex: '#FACC15', on: INK, policy: 'brand-actions', borderOnLight: true },
  green: { hex: '#16A34A', on: INK, policy: 'brand-actions', borderOnLight: false },
  teal: { hex: '#0F766E', on: WHITE, policy: 'brand-actions', borderOnLight: false },
  blush: { hex: '#F9A8D4', on: INK, policy: 'brand-actions', borderOnLight: true },
  black: { hex: '#111111', on: WHITE, policy: 'brand-actions', borderOnLight: false },
  orange: { hex: '#F97316', on: INK, policy: 'brand-actions', borderOnLight: true },
} as const;
const NAMES = Object.keys(TENANTS) as (keyof typeof TENANTS)[];

describe('deriveBrandTheme over the sample tenants (tokens.md §2.4)', () => {
  it.each(NAMES)('%s: keeps the tenant colour, picks its label and policy', (name) => {
    const t = TENANTS[name];
    const d = deriveBrandTheme(t.hex);
    expect(d.policy).toBe(t.policy);
    expect(d.modes.light.border).toBe(t.borderOnLight);
    expect(d.log).toEqual([]);
    if (t.on === null) return;
    for (const mode of MODES) {
      expect(d.modes[mode].fill).toBe(t.hex);
      expect(d.modes[mode].on).toBe(t.on);
    }
  });

  it.each(NAMES.flatMap((name) => MODES.map((mode) => [name, mode] as const)))(
    '%s in %s: every derived pair reaches its bar',
    (name, mode) => {
      const m = deriveBrandTheme(TENANTS[name].hex).modes[mode];
      const { bgSurface, bgCanvas } = themes[mode];
      expect(contrast(m.on, m.fill), 'label on fill').toBeGreaterThanOrEqual(4.5);
      for (const state of ['hover', 'pressed'] as const)
        expect(contrast(m.on, m[state]), `label on ${state}`).toBeGreaterThanOrEqual(4.5);
      for (const bg of [bgSurface, bgCanvas])
        expect(contrast(m.text, bg), 'text-safe tone and focus ring').toBeGreaterThanOrEqual(4.5);
      expect(contrast(m.washText, m.wash), 'wash text on wash').toBeGreaterThanOrEqual(4.5);
      // Step 7: a fill under 3:1 on the surface gets a 1px border in the text-safe tone instead.
      expect(m.border).toBe(contrast(m.fill, bgSurface) < 3);
    },
  );

  // Rulings O96: brand text on the hover grey (the calorie multipliers, the iOS keyboard toolbar) takes the
  // wash text tone, so that tone reaches 4.5:1 on bg.hover as well as on the wash, for any brand.
  const SPREAD = [
    ...Object.values(TENANTS).map((t) => t.hex),
    '#7C3AED',
    '#06B6D4',
    '#84CC16',
    '#FDE68A',
    '#A3E635',
    '#F5F5F5',
    '#38BDF8',
    '#FB7185',
  ];
  it.each(SPREAD.flatMap((hex) => MODES.map((mode) => [hex, mode] as const)))(
    '%s in %s: the wash text tone reaches 4.5:1 on the wash and on bg.hover',
    (hex, mode) => {
      const m = deriveBrandTheme(hex).modes[mode];
      expect(contrast(m.washText, m.wash), 'on the wash').toBeGreaterThanOrEqual(4.5);
      expect(contrast(m.washText, themes[mode].bgHover), 'on bg.hover').toBeGreaterThanOrEqual(4.5);
    },
  );

  // Rulings O73: darker, unless that drops the label under 4.5:1 (green's ink label fell to 4.44:1 and 3.74:1)
  // or can't show (pure black); then both lighter.
  const stepsDarker = (m: { fill: string; hover: string; pressed: string }) =>
    luminance(m.hover) < luminance(m.fill) && luminance(m.pressed) < luminance(m.hover);
  const stepsLighter = (m: { fill: string; hover: string; pressed: string }) =>
    luminance(m.hover) > luminance(m.fill) && luminance(m.pressed) > luminance(m.hover);

  it.each(MODES)(
    'keeps the approved sheet hover and pressed for Sunflower in %s (darker, ink label)',
    (mode) => {
      const m = deriveBrandTheme(TENANTS.sunflower.hex).modes[mode];
      expect(m).toMatchObject({ on: INK, hover: '#EBBF00', pressed: '#DCB300' });
    },
  );

  it.each(MODES)('steps green lighter in %s, so its ink label keeps 4.5:1', (mode) => {
    const m = deriveBrandTheme(TENANTS.green.hex).modes[mode];
    expect(m.on).toBe(INK);
    expect(stepsLighter(m)).toBe(true);
    expect(contrast(INK, m.hover), 'label on hover').toBeGreaterThanOrEqual(4.5);
    expect(contrast(INK, m.pressed), 'label on pressed').toBeGreaterThanOrEqual(4.5);
  });

  it.each(MODES)('still steps a white-labelled brand darker in %s', (mode) => {
    expect(stepsDarker(deriveBrandTheme(TENANTS.pilot.hex).modes[mode])).toBe(true);
  });

  // CIELAB L* from WCAG luminance, written out here rather than taken from the code under test.
  const lStar = (hex: string) => {
    const y = luminance(hex);
    return y > 216 / 24389 ? 116 * Math.cbrt(y) - 16 : (y * 24389) / 27;
  };

  it.each([
    ['#000000', 'lighter'],
    ['#010101', 'lighter'],
    ['#050505', 'lighter'],
    ['#000033', 'lighter'],
    ['#FFFFFF', 'darker'],
    ['#F5F5F5', 'darker'],
  ] as const)('steps %s %s, 3 L* or more a step, with the label at 4.5:1', (hex, way) => {
    for (const mode of MODES) {
      const m = deriveBrandTheme(hex).modes[mode];
      expect((way === 'darker' ? stepsDarker : stepsLighter)(m)).toBe(true);
      expect(Math.abs(lStar(m.hover) - lStar(m.fill)), 'hover shows').toBeGreaterThanOrEqual(3);
      expect(Math.abs(lStar(m.pressed) - lStar(m.hover)), 'pressed shows').toBeGreaterThanOrEqual(
        3,
      );
      for (const state of ['hover', 'pressed'] as const)
        expect(contrast(m.on, m[state]), `label on ${state}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  // The 3 L* rule leaves every step that already showed as it was. It moved two: the black sample (#090909 and
  // #030303 before, 2.6 and 1.65 L*) and the red policy's light pressed (#060915 before, 2.99 L*).
  it.each([
    ['pilot', 'light', '#1340CA', '#0832BC'],
    ['rose', 'light', '#0E121E', '#060814'],
    ['rose', 'dark', '#E6E9ED', '#D9DCDF'],
    ['sunflower', 'light', '#EBBF00', '#DCB300'],
    ['green', 'light', '#2DB056', '#3EBD62'],
    ['teal', 'light', '#006A62', '#005D56'],
    ['blush', 'light', '#EB9BC7', '#DE8FBA'],
    ['black', 'light', '#1A1A1A', '#232323'],
    ['orange', 'light', '#E96800', '#D75F00'],
  ] as const)('gives %s in %s hover %s and pressed %s', (name, mode, hover, pressed) => {
    const m = deriveBrandTheme(TENANTS[name].hex).modes[mode];
    expect({ hover: m.hover, pressed: m.pressed }).toEqual({ hover, pressed });
    expect(Math.abs(lStar(m.hover) - lStar(m.fill))).toBeGreaterThanOrEqual(3);
    expect(Math.abs(lStar(m.pressed) - lStar(m.hover))).toBeGreaterThanOrEqual(3);
  });

  it.each([
    ['#FFFFFF', '#F2F2F2', '#E4E4E4'],
    ['#F5F5F5', '#E8E8E8', '#DBDBDB'],
  ] as const)('keeps %s at hover %s and pressed %s', (hex, hover, pressed) => {
    expect(deriveBrandTheme(hex).modes.light).toMatchObject({ hover, pressed });
  });

  // Components read the border like any colour: it disappears into the fill when the flag is off.
  it.each([
    ['pilot', 'light', '#1D4ED8'],
    ['pilot', 'dark', '#457BFF'],
    ['sunflower', 'light', '#886D00'],
    ['sunflower', 'dark', '#FACC15'],
  ] as const)('gives %s in %s the action border %s', (name, mode, hex) => {
    const d = deriveBrandTheme(TENANTS[name].hex);
    const m = d.modes[mode];
    expect(brandThemeKeys(d, mode).actionBorder).toBe(m.border ? m.text : m.fill);
    expect(brandThemeKeys(d, mode).actionBorder).toBe(hex);
  });

  it('gives Sunflower the approved token sheet values (section 3)', () => {
    const d = deriveBrandTheme('#facc15');
    expect(d.brand).toBe('#FACC15');
    expect(d.modes.light).toMatchObject({
      fill: '#FACC15',
      on: INK,
      text: '#886D00',
      wash: '#FCEEC3',
      border: true,
    });
    expect(d.modes.dark).toMatchObject({ fill: '#FACC15', text: '#FACC15', border: false });
    expect(contrast(INK, '#FACC15').toFixed(1)).toBe('11.2');
  });

  // F1a left the dark primary fill at 2.56:1 on the surface; step 7 answers it with the border.
  it('flags the border on the dark surface for the pilot blue', () => {
    const { dark } = deriveBrandTheme('#1D4ED8').modes;
    expect(contrast(dark.fill, themes.dark.bgSurface)).toBeLessThan(3);
    expect(dark.border).toBe(true);
    expect(contrast(dark.text, themes.dark.bgSurface)).toBeGreaterThanOrEqual(3);
  });

  it('reports the Delta E from every status fill under normal and colour-blind vision', () => {
    const d = deriveBrandTheme('#16A34A');
    expect(d.collisions.map((c) => c.status)).toEqual(['success', 'warning', 'danger', 'info']);
    const success = d.collisions.find((c) => c.status === 'success');
    expect(success?.normal).toBeGreaterThan(0);
    expect(success?.protan).toBeGreaterThan(0);
    expect(success?.deutan).toBeGreaterThan(0);
  });

  it('darkens a mid-tone brand whose best label is under 4.5:1, and logs it', () => {
    const d = deriveBrandTheme('#808080');
    expect(d.modes.light.fill).not.toBe('#808080');
    expect(d.modes.light.on).toBe(WHITE);
    expect(contrast(WHITE, d.modes.light.fill)).toBeGreaterThanOrEqual(4.5);
    expect(d.log).toHaveLength(1);
  });
});

describe('red-brand policy (T5)', () => {
  it('logs no fill adjustment, since its actions never use the fill', () => {
    const d = deriveBrandTheme('#FF0000');
    expect(d.policy).toBe('inverse-actions');
    expect(d.log).toEqual([]);
  });

  it.each(MODES)('switches %s actions to the inverse neutrals for a red brand', (mode) => {
    const d = deriveBrandTheme('#E11D48');
    const t = themes[mode];
    expect(d.collisions.find((c) => c.status === 'danger')?.normal).toBeLessThan(15);
    expect(d.modes[mode]).toMatchObject({
      fill: t.bgInverse,
      on: t.fgInverse,
      text: t.fgPrimary,
      wash: t.bgHover,
      washText: t.fgPrimary,
      border: false,
    });
  });
});

describe('the manifest boundary', () => {
  it.each(['#FACC1', 'FACC15', '#FACC1G', '', '#FACC15 ', 'red', undefined, null, 0xfacc15])(
    'throws on %j',
    (bad) => {
      expect(() => deriveBrandTheme(bad)).toThrow(/Invalid tenant brand colour/);
    },
  );
});

describe('guardrails (F1 requirement 5)', () => {
  it.each([
    'bgCanvas',
    'fgPrimary',
    'borderControl',
    'statusDangerSolid',
    'accentAquaFill',
    'vizCategorical1',
    'glassChrome',
    'chromeBg',
    'scrim',
  ])('a tenant cannot set %s', (key) => {
    expect(() => withTenantBrand(themes.light, { [key]: '#FF0000' })).toThrow(/cannot set/);
  });

  it.each(NAMES)('%s changes only the brand keys', (name) => {
    for (const mode of MODES) {
      const branded = withTenantBrand(
        themes[mode],
        brandThemeKeys(deriveBrandTheme(TENANTS[name].hex), mode),
      );
      const changed = Object.keys(themes[mode]).filter(
        (k) => Reflect.get(branded, k) !== Reflect.get(themes[mode], k),
      );
      const allowed: readonly string[] = BRAND_KEYS;
      expect(changed.filter((k) => !allowed.includes(k))).toEqual([]);
    }
  });

  it('makes the focus ring the text-safe tone', () => {
    const keys = brandThemeKeys(deriveBrandTheme('#FACC15'), 'light');
    expect(keys.focusRing).toBe(keys.actionText);
    expect(keys.focusRing).toBe('#886D00');
  });
});
