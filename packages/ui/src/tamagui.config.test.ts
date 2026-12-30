import { describe, expect, it } from 'vitest';
import manifest from '../../../infra/tenants/pilot.json';
import { DESKTOP_MIN_WIDTH_PX, DESKTOP_RANGE_MIN_PX, TABLET_RANGE_MIN_PX } from './breakpoints';
import {
  paceBubbleTokens,
  type PaceSliderWarning,
} from './components/pace-slider/pace-slider-math';
import { config } from './tamagui.config';
import { BRAND_KEYS, brandThemeKeys, deriveBrandTheme } from './tokens/brand-theme';
import { contrast } from './tokens/contrast';
import { themes as floodlight } from './tokens/floodlight.generated';
import { legacyAliases } from './tokens/legacy-aliases';

const themeColor = (value: unknown): string => {
  if (typeof value === 'string') return value;
  if (value !== null && typeof value === 'object' && 'val' in value) {
    const inner = Reflect.get(value, 'val');
    if (typeof inner === 'string') return inner;
  }
  return String(value);
};

const MODES = ['light', 'dark'] as const;
const theme = (name: string): Record<string, unknown> => {
  const found: unknown = Reflect.get(config.themes, name);
  if (found === null || typeof found !== 'object') throw new Error(`No ${name} theme`);
  return Object.fromEntries(Object.entries(found));
};
const key = (name: string, k: string) => themeColor(theme(name)[k]);

describe('themes', () => {
  it('ships light, dark and their glass sub-themes only (client and coach role themes dropped, T9)', () => {
    expect(Object.keys(config.themes).sort()).toEqual([
      'dark',
      'dark_glass',
      'light',
      'light_glass',
    ]);
  });

  it.each(MODES)('%s carries every Floodlight semantic key outside the brand slot', (mode) => {
    const brandKeys: readonly string[] = BRAND_KEYS;
    for (const [k, hex] of Object.entries(floodlight[mode]))
      if (!brandKeys.includes(k)) expect(key(mode, k), k).toBe(hex);
  });

  it.each(MODES)(
    '%s derives every action key and the focus ring from the tenant colour',
    (mode) => {
      const derived = brandThemeKeys(deriveBrandTheme(manifest.branding.colors.primary), mode);
      for (const [k, hex] of Object.entries(derived)) expect(key(mode, k), k).toBe(hex);
      expect(key(mode, 'actionBg')).toBe(manifest.branding.colors.primary);
      // Hover, pressed, links and the ring no longer use the token data's ultramarine (F1a's in-between state).
      for (const k of ['actionBgHover', 'actionBgPressed', 'actionText', 'focusRing'])
        expect(key(mode, k), k).not.toBe(floodlight[mode][k as keyof (typeof floodlight)['light']]);
      for (const [alias, k] of [
        ['primary', 'actionBg'],
        ['primaryHover', 'actionBgHover'],
        ['primaryFg', 'actionFg'],
        ['accent', 'actionText'],
      ] as const)
        expect(key(mode, alias), alias).toBe(derived[k]);
    },
  );

  // Tamagui fills a sub-theme from its parent, so compare the two.
  it.each(MODES)('%s glass overrides only the chrome keys', (mode) => {
    const changed = Object.keys(theme(mode)).filter(
      (k) => key(`${mode}_glass`, k) !== key(mode, k),
    );
    expect(changed.sort()).toEqual(['chromeBg', 'chromeBorder', 'sheetBg']);
    expect(key(`${mode}_glass`, 'chromeBg')).toBe(floodlight[mode].glassChrome);
  });
});

describe('legacy aliases', () => {
  it.each(MODES)('point every old name in %s at its Floodlight value', (mode) => {
    for (const [oldName, k] of Object.entries(legacyAliases))
      expect(key(mode, oldName), oldName).toBe(key(mode, k));
  });

  it('cover the names screens read today', () => {
    for (const name of ['canvas', 'cardBg', 'elevatedBg', 'textMuted', 'danger', 'screenBg'])
      expect(legacyAliases).toHaveProperty(name);
    expect(key('light', 'cardBg')).toBe(floodlight.light.bgSurface);
    expect(key('dark', 'textMuted')).toBe(floodlight.dark.fgSecondary);
  });

  // Buttons, badges, avatars and the pace slider's drag bubble put these labels on these fills, in both modes.
  it.each(MODES)('%s: each fill label reaches 4.5:1 on its fill', (mode) => {
    for (const [fill, label] of [
      ['primary', 'primaryFg'],
      ['accent', 'accentFg'],
      ['danger', 'dangerFg'],
      ['warning', 'warningFg'],
      ['accentText', 'accentFg'],
      ['alertText', 'dangerFg'],
      ['milestoneFill', 'accentAquaOnFill'],
    ] as const)
      expect(
        contrast(key(mode, label), key(mode, fill)),
        `${label} on ${fill}`,
      ).toBeGreaterThanOrEqual(4.5);
  });

  it.each(MODES)('%s: the pace slider drag bubble label reaches 4.5:1 on its fill', (mode) => {
    const expected = {
      floor: { fill: 'alertText', label: 'dangerFg' },
      beyond: { fill: 'milestoneFill', label: 'accentAquaOnFill' },
      custom: { fill: 'accentText', label: 'accentFg' },
      none: { fill: 'accentText', label: 'accentFg' },
    } as const;
    for (const [state, tokens] of Object.entries(expected)) {
      const got = paceBubbleTokens(state as PaceSliderWarning);
      expect(got, state).toEqual(tokens);
      expect(contrast(key(mode, got.label), key(mode, got.fill)), state).toBeGreaterThanOrEqual(
        4.5,
      );
    }
  });

  it("gives Tamagui 3's skins kebab-case keys with the Floodlight values", () => {
    for (const mode of MODES) {
      expect(key(mode, 'border-color')).toBe(floodlight[mode].borderSubtle);
      expect(key(mode, 'border-color-hover')).toBe(floodlight[mode].borderControl);
      // Placeholders need 4.5:1; until F1 the inputs showed config v4's grey.
      expect(key(mode, 'placeholder-color')).toBe(floodlight[mode].fgFaint);
    }
  });
});

describe('width ranges (rulings O8)', () => {
  type Query = { minWidth?: number; maxWidth?: number };
  const matches = (q: Query, width: number) =>
    (q.minWidth === undefined || width >= q.minWidth) &&
    (q.maxWidth === undefined || width <= q.maxWidth);
  const range = (width: number) => {
    const tablet = matches(config.media.tablet, width);
    const desktop = matches(config.media.desktop, width);
    if (tablet && desktop) throw new Error(`${width} px is in two ranges`);
    if (tablet) return 'tablet';
    return desktop ? 'desktop' : 'phone';
  };

  it('has phone below 744 px, tablet 744 to 1199 px and desktop from 1200 px', () => {
    expect([TABLET_RANGE_MIN_PX, DESKTOP_RANGE_MIN_PX]).toEqual([744, 1200]);
    expect([375, 743, 743.5].map(range)).toEqual(['phone', 'phone', 'phone']);
    // iPad mini portrait 744, 11-inch iPad landscape 1194, a fractional web width just under 1200
    expect([744, 1194, 1199, 1199.98].map(range)).toEqual(['tablet', 'tablet', 'tablet', 'tablet']);
    // iPad Pro 11-inch (M4) landscape 1210, 13-inch iPads landscape 1366
    expect([1200, 1210, 1366, 1440].map(range)).toEqual([
      'desktop',
      'desktop',
      'desktop',
      'desktop',
    ]);
  });

  it('keeps md at 768 px until screens stop using it', () => {
    expect(config.media.md.minWidth).toBe(DESKTOP_MIN_WIDTH_PX);
    expect(DESKTOP_MIN_WIDTH_PX).toBe(768);
  });
});

// U4: Tamagui 3 dropped config v4. These are the v4 values the app keeps, so the look holds.
describe('config v4 scales', () => {
  it('keeps the size, space and radius scales', () => {
    const value = (token: unknown) => Number(Reflect.get(Object(token), 'val') ?? token);
    expect(value(config.tokens.size['4'])).toBe(44);
    expect(value(config.tokens.space['4'])).toBe(18);
    expect(value(config.tokens.space['1-5'])).toBe(4);
    expect(value(config.tokens.radius['4'])).toBe(9);
  });
});
