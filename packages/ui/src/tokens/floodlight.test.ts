import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { render } from '../../scripts/generate-tokens.mjs';
import { COMPILED_BRAND } from '../theme/tenant-brand';
import { brandThemeKeys, deriveBrandTheme, withTenantBrand } from './brand-theme';
import { channels, contrast, luminance } from './contrast';
import { componentTokens, elevation, glass, primitiveColors, themes } from './floodlight.generated';

type Mode = 'light' | 'dark';
type Theme = Record<string, string>;
const MODES: Mode[] = ['light', 'dark'];
const theme = (mode: Mode): Theme => themes[mode];

const camel = (path: string) =>
  path
    .split('.')
    .map((part, i) => (i ? part.charAt(0).toUpperCase() + part.slice(1) : part))
    .join('');
const hexOf = (mode: Mode, path: string) => {
  const value = theme(mode)[camel(path)];
  if (value === undefined) throw new Error(`No ${path} in the ${mode} theme`);
  return value;
};
// What ships: the token data with the compiled brand (Sunflower) on the action keys, as tamagui.config.ts builds it.
const shipped = (mode: Mode): Theme =>
  withTenantBrand(themes[mode], brandThemeKeys(deriveBrandTheme(COMPILED_BRAND), mode));
const shippedHex = (mode: Mode, path: string) => {
  const value = shipped(mode)[camel(path)];
  if (value === undefined) throw new Error(`No ${path} in the shipped ${mode} theme`);
  return value;
};

// ---------- glass: the tint at its alpha over each solid backdrop, rounded to 8-bit (rulings O55)
const BACKDROP_STEPS = ['300', '500', '700', '900'];
const backdrops = (): [string, string][] => {
  const families = new Set(Object.keys(primitiveColors).map((k) => k.replace(/\d+$/, '')));
  families.delete('white');
  return [
    ['white', primitiveColors.white],
    ['black', '#000000'],
    ...[...families].flatMap((family) =>
      BACKDROP_STEPS.map((step): [string, string] => {
        const hex: unknown = Reflect.get(primitiveColors, `${family}${step}`);
        if (typeof hex !== 'string') throw new Error(`No ${family}.${step} primitive`);
        return [`${family}.${step}`, hex];
      }),
    ),
  ];
};
const blend = (tint: string, backdrop: string) => {
  const m = /^rgba\((\d+),(\d+),(\d+),([\d.]+)\)$/.exec(tint);
  if (!m) throw new Error(`Not an rgba() glass tint: ${tint}`);
  const alpha = Number(m[4]);
  const top = [m[1], m[2], m[3]].map((n) => Number(n) / 255);
  const mixed = channels(backdrop).map((c, i) => alpha * (top[i] ?? 0) + (1 - alpha) * c);
  return `#${mixed
    .map((c) =>
      Math.round(c * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
};
const worstOnGlass = (mode: Mode, tier: 'chrome' | 'sheet', fg: string) =>
  Math.min(...backdrops().map(([, hex]) => contrast(fg, blend(hexOf(mode, `glass.${tier}`), hex))));

describe('the generated token module', () => {
  it('is up to date with tokens.floodlight.json', () => {
    const script = fileURLToPath(new URL('../../scripts/generate-tokens.mjs', import.meta.url));
    // Throws, failing the test, when the generator's --check exits non-zero.
    execFileSync(process.execPath, [script, '--check'], { stdio: 'pipe' });
    // Starting node and prettier under CI's parallel test load can pass the default 5 s.
  }, 30_000);

  const source = new URL(
    '../../../../docs/revamp/reference/tokens.floodlight.json',
    import.meta.url,
  );
  /** The token JSON with the value at a dotted path replaced or added. */
  const sourceWith = (path: string, value: unknown) => {
    const json: unknown = JSON.parse(readFileSync(source, 'utf8'));
    const keys = path.split('.');
    const last = keys.pop() ?? '';
    const parent = keys.reduce<unknown>((node, k) => Reflect.get(Object(node), k), json);
    Reflect.set(Object(parent), last, value);
    return json;
  };
  const BROKEN: [string, string, unknown, RegExp][] = [
    [
      'a wrong $extensions.resolved',
      'semantic.light.color.fg.primary.$extensions.resolved',
      '#123456',
      /fg\.primary resolves to #171B28, but \$extensions\.resolved says #123456/,
    ],
    [
      'an unknown path',
      'semantic.light.color.fg.primary.$value',
      '{primitive.color.neutral.901}',
      /unknown token path "primitive\.color\.neutral\.901"/,
    ],
    [
      'a bad colour',
      'semantic.dark.color.fg.primary.$value',
      'blue',
      /"blue" is not a #RRGGBB or rgba\(\) colour/,
    ],
    [
      'a scrim off its base and alpha',
      'semantic.light.color.scrim.$value',
      'rgba(23,27,40,0.5)',
      /scrim is rgba\(23,27,40,0\.5\), its base and alpha give rgba\(23,27,40,0\.4\)/,
    ],
    [
      'a component token on a missing key',
      'component.button.primary.bg',
      '{action.nope}',
      /component token points at missing "action\.nope"/,
    ],
    [
      'an overlay shadow without its dark value',
      'primitive.elevation.overlay.$extensions',
      {},
      /unknown token path "primitive\.elevation\.overlay\.\$extensions\.dark"/,
    ],
    [
      'a key in one mode only',
      'semantic.dark.color.extra',
      { $value: '#FFFFFF' },
      /light and dark semantic keys differ/,
    ],
  ];
  it.each(BROKEN)('fails to generate from %s', async (_, path, value, message) => {
    await expect(render(sourceWith(path, value))).rejects.toThrow(message);
  });

  // Rulings O62: the approved changes live in the JSON, so the generator only transforms it.
  it('carries the approved token and kit sheet changes in the JSON itself (O52, O55, O66)', () => {
    const json: unknown = JSON.parse(readFileSync(source, 'utf8'));
    const at = (path: string): unknown =>
      path.split('.').reduce<unknown>((node, k) => Reflect.get(Object(node), k), json);
    for (const mode of MODES) {
      expect(at(`semantic.${mode}.color.accent.volt`), mode).toBeUndefined();
      expect(at(`semantic.${mode}.color.status.warning.solid.$value`), mode).toBe(
        '{primitive.color.amber.500}',
      );
    }
    expect(at('primitive.elevation.overlay.$extensions.dark')).toBe(
      '0 12px 32px -8px rgba(0,0,0,0.65)',
    );
    expect(at('component.tabBar.itemSelected')).toBe('{action.washText}');
    expect(at('component.button.secondary.bg')).toBe('transparent');
    // 20-foundation.md F5: an fg.primary layer at 8% on hover and 14% pressed, not bg.hover (= bg.raised in dark).
    const layer = {
      bgHover: { base: '{fg.primary}', alpha: 0.08 },
      bgPressed: { base: '{fg.primary}', alpha: 0.14 },
    };
    expect(at('component.button.ghost')).toEqual({
      bg: 'transparent',
      fg: '{fg.primary}',
      ...layer,
    });
    expect(at('component.button.secondary')).toMatchObject(layer);
    expect(at('component.button.destructive.border')).toBe('{status.danger.border}');
    expect(at('component.chip.severeAllergy.borderDark')).toBe('1px {status.danger.border}');
  });

  it('passes JSON values through without an overlay', async () => {
    const out = await render(sourceWith('component.tabBar.itemSelected', '{action.text}'));
    expect(out).toContain("itemSelected: '$actionText'");
  });

  it('maps the kit sheet button and chip values to theme keys (O66)', () => {
    expect(componentTokens.button.secondary.bg).toBe('transparent');
    const layer = {
      bgHover: { base: '$fgPrimary', alpha: 0.08 },
      bgPressed: { base: '$fgPrimary', alpha: 0.14 },
    };
    expect(componentTokens.button.ghost).toEqual({ bg: 'transparent', fg: '$fgPrimary', ...layer });
    expect(componentTokens.button.secondary).toMatchObject(layer);
    expect(componentTokens.button.destructive.border).toBe('$statusDangerBorder');
    expect(componentTokens.chip.severeAllergy.borderDark).toBe('1px $statusDangerBorder');
  });

  it('has the same semantic keys in light and dark', () => {
    expect(Object.keys(theme('dark')).sort()).toEqual(Object.keys(theme('light')).sort());
  });

  it('adds border.controlStrong: neutral.700 in light, neutral.400 in dark (rulings O55)', () => {
    expect(theme('light').borderControlStrong).toBe(primitiveColors.neutral700);
    expect(theme('dark').borderControlStrong).toBe(primitiveColors.neutral400);
  });

  it('gives the glass sub-themes only the chrome keys, which equal the solid surfaces otherwise', () => {
    for (const mode of MODES) {
      expect(Object.keys(themes[`${mode}_glass`]).sort()).toEqual([
        'chromeBg',
        'chromeBorder',
        'sheetBg',
      ]);
      expect(theme(mode).chromeBg).toBe(theme(mode).bgSurface);
      expect(theme(mode).chromeBorder).toBe(theme(mode).borderSubtle);
      expect(theme(mode).sheetBg).toBe(theme(mode).bgRaised);
      expect(themes[`${mode}_glass`].chromeBg).toBe(theme(mode).glassChrome);
      expect(themes[`${mode}_glass`].sheetBg).toBe(theme(mode).glassSheet);
    }
  });

  it('uses the wash-text tone for the selected tab on the wash pill (rulings O52)', () => {
    expect(componentTokens.tabBar.itemSelected).toBe('$actionWashText');
    expect(componentTokens.tabBar.indicator).toBe('$actionWash');
  });

  it('points every component colour at a theme key that exists', () => {
    const refs = JSON.stringify(componentTokens).match(/\$[a-zA-Z0-9]+/g) ?? [];
    expect(refs.length).toBeGreaterThan(20);
    for (const ref of refs) expect(theme('light')).toHaveProperty(ref.slice(1));
  });
});

// ---------- rule D1 (F1 requirement 7)
const AMBER_500_AND_DARKER = ['500', '600', '700', '800', '900', '950'].map((s): unknown =>
  Reflect.get(primitiveColors, `amber${s}`),
);
const VOLT: string[] = Object.entries(primitiveColors)
  .filter(([key]) => key.startsWith('volt'))
  .map(([, hex]) => hex);
const d1Violations = (t: Theme) => [
  ...Object.entries(t)
    .filter(
      ([key, value]) =>
        !key.startsWith('viz') && (key.startsWith('accentVolt') || VOLT.includes(value)),
    )
    .map(([key]) => `${key} uses volt outside viz.*`),
  ...(AMBER_500_AND_DARKER.includes(t.statusWarningSolid)
    ? []
    : ['statusWarningSolid is lighter than amber.500']),
];

describe('rule D1', () => {
  it.each(MODES)('holds in %s, in the token data and with the compiled brand', (mode) => {
    expect(d1Violations(theme(mode))).toEqual([]);
    expect(d1Violations(shipped(mode))).toEqual([]);
  });

  it('fails on a volt UI token or a light warning fill', () => {
    const bad = {
      ...theme('light'),
      accentVoltFill: primitiveColors.volt400,
      statusWarningSolid: primitiveColors.amber400,
    };
    expect(d1Violations(bad)).toEqual([
      'accentVoltFill uses volt outside viz.*',
      'statusWarningSolid is lighter than amber.500',
    ]);
  });

  it('keeps volt in the viz palette', () => {
    expect(
      Object.entries(theme('light')).some(([k, v]) => k.startsWith('viz') && VOLT.includes(v)),
    ).toBe(true);
  });

  it('sets the warning solid to amber.500 in both modes, with a border on light surfaces', () => {
    for (const mode of MODES) expect(theme(mode).statusWarningSolid).toBe(primitiveColors.amber500);
    expect(
      contrast(theme('light').statusWarningBorder ?? '', theme('light').bgSurface ?? ''),
    ).toBeGreaterThanOrEqual(3);
  });
});

describe('elevation (F1 requirement 8)', () => {
  it('gives light cards a border and a soft shadow', () => {
    expect(elevation.light.card).toMatch(/rgba\(22,26,32,/);
    expect(componentTokens.card.border).toBe('$borderSubtle');
  });

  it('uses no card or sheet shadows in dark, where surfaces step up instead', () => {
    expect([elevation.dark.card, elevation.dark.sheet]).toEqual([null, null]);
    const [canvas, surface, raised] = ['bg.canvas', 'bg.surface', 'bg.raised'].map((k) =>
      luminance(hexOf('dark', k)),
    );
    expect(canvas).toBeLessThan(surface ?? 0);
    expect(surface).toBeLessThan(raised ?? 0);
  });

  // The approved F5 kit sheet draws the overlay shadow in dark too (O66, Part C).
  it('gives floating overlays a real dark shadow', () => {
    expect(elevation.dark.overlay).toBe('0 12px 32px -8px rgba(0,0,0,0.65)');
  });

  it('uses no card shadows on iOS', () => {
    expect(elevation.ios.card).toBeNull();
  });
});

// ---------- contrast: every pair in tokens.md §6.3 and §6.4, as the approved token sheet computes them
// [foreground, background, minimum ratio]; volt pairs went with accent.volt.* (D1).
const PAIRS: [string, string, number][] = [
  ['fg.primary', 'bg.canvas', 4.5],
  ['fg.primary', 'bg.surface', 4.5],
  ['fg.primary', 'bg.raised', 4.5],
  ['fg.primary', 'bg.sunken', 4.5],
  ['fg.secondary', 'bg.canvas', 4.5],
  ['fg.secondary', 'bg.surface', 4.5],
  ['fg.secondary', 'bg.sunken', 4.5],
  // placeholders use fg.faint
  ['fg.faint', 'bg.canvas', 4.5],
  ['fg.faint', 'bg.surface', 4.5],
  ['fg.faint', 'bg.sunken', 4.5],
  ['fg.faint', 'bg.field', 4.5],
  ['fg.primary', 'bg.field', 4.5],
  ['fg.inverse', 'bg.inverse', 4.5],
  ['border.control', 'bg.surface', 3],
  ['border.control', 'bg.field', 3],
  ['border.control', 'bg.canvas', 3],
  ['action.fg', 'action.bg', 4.5],
  ['action.fg', 'action.bgHover', 4.5],
  ['action.fg', 'action.bgPressed', 4.5],
  // A filled action's edge: the fill itself, or its 1px border when the fill is under 3:1 (tokens.md §2.4
  // step 7). The border key equals the fill when no border is needed.
  ['action.border', 'bg.surface', 3],
  ['action.border', 'bg.canvas', 3],
  ['action.text', 'bg.surface', 4.5],
  ['action.text', 'bg.canvas', 4.5],
  ['action.washText', 'action.wash', 4.5],
  ['focus.ring', 'bg.surface', 3],
  ['focus.ring', 'bg.canvas', 3],
  ...['success', 'warning', 'danger', 'info'].flatMap((s): [string, string, number][] => [
    [`status.${s}.text`, 'bg.surface', 4.5],
    [`status.${s}.text`, 'bg.canvas', 4.5],
    [`status.${s}.washText`, `status.${s}.wash`, 4.5],
    [`status.${s}.onSolid`, `status.${s}.solid`, 4.5],
    [`status.${s}.border`, 'bg.surface', 3],
  ]),
  ['accent.aqua.onFill', 'accent.aqua.fill', 4.5],
  ['accent.aqua.text', 'bg.surface', 4.5],
  ['accent.aqua.washText', 'accent.aqua.wash', 4.5],
  ['accent.aqua.strong', 'bg.surface', 3],
  ['viz.axisLabel', 'bg.surface', 4.5],
  ['viz.goalLine', 'bg.surface', 3],
  ['viz.goalLine', 'viz.goalBand', 3],
];

describe('contrast, with the compiled brand on the action keys', () => {
  it.each(MODES.flatMap((mode) => PAIRS.map(([fg, bg, need]) => [mode, fg, bg, need] as const)))(
    '%s: %s on %s reaches %s:1',
    (mode, fg, bg, need) => {
      expect(contrast(shippedHex(mode, fg), shippedHex(mode, bg))).toBeGreaterThanOrEqual(need);
    },
  );

  // Sunflower's fill is 1.50:1 on the light surface, so light mode relies on the border (ADR-0019 decision 3).
  it('draws the light edge with the border and the dark edge with the fill', () => {
    const fillOn = (mode: Mode) =>
      contrast(shippedHex(mode, 'action.bg'), shippedHex(mode, 'bg.surface'));
    expect(fillOn('light')).toBeLessThan(3);
    expect(shippedHex('light', 'action.border')).toBe(shippedHex('light', 'action.text'));
    expect(fillOn('dark')).toBeGreaterThanOrEqual(3);
    expect(shippedHex('dark', 'action.border')).toBe(shippedHex('dark', 'action.bg'));
  });

  it.each(MODES)('separates %s fg.disabled from the surface without a minimum (exempt)', (mode) => {
    expect(contrast(hexOf(mode, 'fg.disabled'), hexOf(mode, 'bg.surface'))).toBeGreaterThan(1.5);
  });
});

describe('control borders at 3:1 on the surface they sit on (rulings O53, O55)', () => {
  it.each(MODES)('%s: border.control on canvas, surface and field', (mode) => {
    for (const bg of ['bg.canvas', 'bg.surface', 'bg.field'])
      expect(contrast(hexOf(mode, 'border.control'), hexOf(mode, bg))).toBeGreaterThanOrEqual(3);
  });

  it.each(MODES)(
    '%s: border.controlStrong on raised and on sheet and chrome glass, worst case',
    (mode) => {
      const strong = hexOf(mode, 'border.controlStrong');
      expect(contrast(strong, hexOf(mode, 'bg.raised'))).toBeGreaterThanOrEqual(3);
      expect(worstOnGlass(mode, 'sheet', strong)).toBeGreaterThanOrEqual(3);
      expect(worstOnGlass(mode, 'chrome', strong)).toBeGreaterThanOrEqual(3);
    },
  );

  it('matches the figures of the approved follow-up (O55)', () => {
    const onRaised = (mode: Mode, key: string) =>
      contrast(hexOf(mode, key), hexOf(mode, 'bg.raised')).toFixed(2);
    expect([
      onRaised('light', 'border.control'),
      onRaised('light', 'border.controlStrong'),
    ]).toEqual(['3.29', '7.26']);
    expect([onRaised('dark', 'border.control'), onRaised('dark', 'border.controlStrong')]).toEqual([
      '2.71',
      '6.52',
    ]);
    expect(worstOnGlass('light', 'sheet', hexOf('light', 'border.control')).toFixed(2)).toBe(
      '2.68',
    );
  });

  it("reproduces the token data's measured glass worst cases with 8-bit rounding", () => {
    for (const mode of MODES)
      for (const tier of ['chrome', 'sheet'] as const)
        for (const [key, want] of Object.entries(glass[mode].measured[`${tier}WorstCase`]))
          expect(worstOnGlass(mode, tier, hexOf(mode, key)).toFixed(2)).toBe(want.toFixed(2));
  });
});

describe('the token source', () => {
  it('has no hand-typed hex in the theme files outside the generated module', () => {
    for (const file of ['../tamagui.config.ts', './legacy-aliases.ts', '../breakpoints.ts']) {
      const text = readFileSync(new URL(file, import.meta.url), 'utf8');
      expect(text, file).not.toMatch(/#[0-9a-f]{6}\b/i);
    }
  });
});
