import { describe, expect, it } from 'vitest';
import { channels, contrast } from '../tokens/contrast';
import { primitiveColors, themes } from '../tokens/floodlight.generated';

/**
 * F3's legibility test (docs/revamp/20-foundation.md#f3-glass-chrome, "Done when"): worst-case contrast
 * at the token alphas over the tokens.md §9.3 backdrops, with the blended colour rounded to 8-bit
 * channels before the ratio is taken (rulings O55).
 */

type Theme = (typeof themes)['light'] | (typeof themes)['dark'];
const TINTS = ['glassChrome', 'glassSheet'] as const;
type Tint = (typeof TINTS)[number];
type Key = 'fgPrimary' | 'fgSecondary' | 'borderControlStrong';

/**
 * The bars. Chrome carries only `fg.primary`, held to 7:1. Sheet text is `fg.primary` and
 * `fg.secondary` at 4.5:1; links use `fg.primary` (O52). Brand, faint and placeholder text never sit
 * directly on glass, so they have no bar here. A control's `border.controlStrong` is 3:1 on both.
 */
const BARS: Record<Tint, [Key, number][]> = {
  glassChrome: [
    ['fgPrimary', 7],
    ['borderControlStrong', 3],
  ],
  glassSheet: [
    ['fgPrimary', 4.5],
    ['fgSecondary', 4.5],
    ['borderControlStrong', 3],
  ],
};

/** Black, white, and steps 300/500/700/900 of every hue family: 46 patches (tokens.md §9.3). */
const backdrops = (): [string, string][] => {
  const families = new Set(Object.keys(primitiveColors).map((k) => k.replace(/\d+$/, '')));
  families.delete('white');
  return [
    ['white', primitiveColors.white],
    ['black', '#000000'],
    ...[...families].flatMap((family) =>
      ['300', '500', '700', '900'].map((step): [string, string] => {
        const hex: unknown = Reflect.get(primitiveColors, `${family}${step}`);
        if (typeof hex !== 'string') throw new Error(`No ${family}.${step} primitive`);
        return [`${family}.${step}`, hex];
      }),
    ),
  ];
};

/** The tint at its alpha over a solid patch, each channel rounded to 8 bits (O55). */
const blend = (tint: string, backdrop: string): string => {
  const m = /^rgba\((\d+),(\d+),(\d+),([\d.]+)\)$/.exec(tint);
  if (!m) throw new Error(`Not an rgba() glass tint: ${tint}`);
  const alpha = Number(m[4]);
  const top = [m[1], m[2], m[3]].map((n) => Number(n) / 255);
  return `#${channels(backdrop)
    .map((c, i) =>
      Math.round((alpha * (top[i] ?? 0) + (1 - alpha) * c) * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
};

const worstCase = (fg: string, tint: string) =>
  Math.min(...backdrops().map(([, hex]) => contrast(fg, blend(tint, hex))));

/** Every pair under its bar, as readable lines. Empty means the theme passes. */
const failures = (theme: Theme): string[] =>
  TINTS.flatMap((tint) =>
    BARS[tint].flatMap(([key, bar]) => {
      const ratio = worstCase(theme[key], theme[tint]);
      return ratio >= bar ? [] : [`${key} on ${tint}: ${ratio.toFixed(2)}:1 < ${bar}:1`];
    }),
  );

const withAlpha = (tint: string, alpha: number) => tint.replace(/[\d.]+\)$/, `${alpha})`);

describe('glass legibility at the token alphas, worst case (F3)', () => {
  it('tests the 46 backdrops of tokens.md §9.3', () => {
    expect(backdrops()).toHaveLength(46);
  });

  it('rounds the blend to 8-bit channels before the ratio (O55)', () => {
    expect(blend('rgba(252,253,255,0.91)', '#000000')).toBe('#e5e6e8');
    // With fractions this pair reads 2.69:1 (the glass sheet's figure); the 8-bit rule gives 2.68:1.
    expect(worstCase(themes.light.borderControl, themes.light.glassSheet).toFixed(2)).toBe('2.68');
  });

  it.each(['light', 'dark'] as const)('%s: every bar holds', (mode) => {
    expect(failures(themes[mode])).toEqual([]);
  });

  it('matches the approved figures', () => {
    const fig = (mode: 'light' | 'dark', key: Key, tint: Tint) =>
      worstCase(themes[mode][key], themes[mode][tint]).toFixed(2);
    expect([
      fig('light', 'fgPrimary', 'glassChrome'),
      fig('dark', 'fgPrimary', 'glassChrome'),
    ]).toEqual(['7.12', '7.19']);
    // Spec requirement 5: the strong border on sheet glass, worst case.
    expect([
      fig('light', 'borderControlStrong', 'glassSheet'),
      fig('dark', 'borderControlStrong', 'glassSheet'),
    ]).toEqual(['5.92', '4.50']);
  });

  // One step under the lowest passing alpha of each tier's tightest bar.
  it.each([
    ['light', 'glassChrome', 0.65, 'fgPrimary on glassChrome'],
    ['dark', 'glassChrome', 0.75, 'fgPrimary on glassChrome'],
    ['light', 'glassSheet', 0.79, 'fgSecondary on glassSheet'],
    ['dark', 'glassSheet', 0.82, 'fgSecondary on glassSheet'],
  ] as const)('%s: fails when %s drops to %s', (mode, tint, alpha, pair) => {
    const lowered = { ...themes[mode], [tint]: withAlpha(themes[mode][tint], alpha) };
    expect(failures(lowered).join('\n')).toContain(pair);
  });
});
