import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { glassDeckLook, glassDeckSpec, raisedChipRecipe, wellRecipe } from './glass-spec';
import { glassDeckWebCss } from './glass-web-css';
import { GLASS_DECK_SHADOWS } from './shadows';
import { GLASS_SOLID, GLASS_TINTS } from './tuning';
import { glassDeckVars } from './web-vars';

const none = {
  reduceTransparency: false,
  highContrast: false,
  solidBars: false,
  blurUnavailable: false,
};

describe('glassDeckLook reuses the platform rule', () => {
  it('is glass, solid for each switch, and contrast beats solid', () => {
    expect(glassDeckLook(none)).toBe('glass');
    for (const k of ['reduceTransparency', 'solidBars', 'blurUnavailable'] as const)
      expect(glassDeckLook({ ...none, [k]: true })).toBe('solid');
    expect(glassDeckLook({ ...none, highContrast: true, solidBars: true })).toBe('contrast');
  });
});

describe('glassDeckSpec', () => {
  it('reads each depth tint and blur from the tuning tokens', () => {
    const far = glassDeckSpec('far', 'light', 'glass');
    const mid = glassDeckSpec('mid', 'light', 'glass');
    const near = glassDeckSpec('near', 'dark', 'glass');
    expect([far.fill, mid.fill]).toEqual([GLASS_TINTS.light.g1, GLASS_TINTS.light.g2]);
    expect(near.fill).toBe(GLASS_TINTS.dark.g3);
    expect(far.blur).toBeNull();
    expect(mid.blur).toEqual({ px: 5.5, saturation: 1.6 });
    expect(near.blur).toEqual({ px: 10, saturation: 1.7 });
    expect(far.lightEdge).toBeNull();
    expect(mid.lightEdge?.angleDeg).toBe(140);
  });
  it('takes the dock, back-card and turning-card tints', () => {
    expect(glassDeckSpec('mid', 'light', 'glass', 'g1').fill).toBe(GLASS_TINTS.light.g1);
    expect(glassDeckSpec('mid', 'dark', 'glass', 'g2f').fill).toBe(GLASS_TINTS.dark.g2f);
    expect(glassDeckSpec('far', 'dark', 'glass', 'gd2').fill).toBe(GLASS_TINTS.dark.gd2);
  });
  it('swaps the live blur for frozen glass on a turning card (g2f)', () => {
    expect(glassDeckSpec('mid', 'light', 'glass', 'g2f').blur).toBeNull();
    expect(glassDeckSpec('mid', 'light', 'glass', 'g1').blur).toEqual({ px: 5.5, saturation: 1.6 });
    expect(glassDeckWebCss()).toContain(
      '[data-gd-tint="g2f"]{--gd-fill:var(--gd-g2f);--gd-shadow-now:0 0 0 0 transparent;-webkit-backdrop-filter:none',
    );
  });
  it('gives a turning card (g2f) no outer shadow, as the prototype does; other tints keep theirs', () => {
    for (const mode of ['light', 'dark'] as const) {
      expect(glassDeckSpec('mid', mode, 'glass', 'g2f').shadow).toEqual([]);
      expect(glassDeckSpec('mid', mode, 'solid', 'g2f').shadow).toEqual([]);
      expect(glassDeckSpec('mid', mode, 'glass', 'g1').shadow).toEqual(
        GLASS_DECK_SHADOWS[mode].shadowNear,
      );
    }
  });
  it('uses the ruled opaque fills and no blur on the solid fallback, keeping edge, sheen, shadow', () => {
    const s = glassDeckSpec('mid', 'light', 'solid');
    expect(s.fill).toBe(GLASS_SOLID.light.midNear);
    expect(glassDeckSpec('far', 'dark', 'solid').fill).toBe('#061b20');
    expect(s.blur).toBeNull();
    expect(s.sheen).toBe(glassDeckSpec('mid', 'light', 'glass').sheen);
    expect(s.shadow).toEqual(glassDeckSpec('mid', 'light', 'glass').shadow);
  });
  it('draws the edge in ink-2 in high contrast, without the light edge', () => {
    const c = glassDeckSpec('near', 'light', 'contrast');
    expect(c.edge).toBe('#34494c');
    expect(c.lightEdge).toBeNull();
  });
});

describe('recipes', () => {
  it('well and chip carry the doc numbers', () => {
    expect(wellRecipe('light')).toMatchObject({ radius: 16, padding: 16 });
    expect(raisedChipRecipe('dark')).toMatchObject({
      height: 24,
      radius: 12,
      paddingStart: 8,
      paddingEnd: 10,
    });
  });
});

describe('web stylesheet', () => {
  const css = glassDeckWebCss();
  it('leaves the Glass Deck variables to their one gd-vars sheet (ADR-0028 W4-shell fix)', () => {
    expect(css).not.toContain('--gd-base:');
    expect(css).not.toContain(':root{');
    expect(css).not.toContain('html.t_dark{');
  });
  it('carries the fallbacks, high contrast last', () => {
    expect(css).toContain('@supports not ((backdrop-filter:blur(1px))');
    expect(css).toContain('@media (prefers-reduced-transparency:reduce)');
    expect(css.lastIndexOf('prefers-contrast:more')).toBeGreaterThan(
      css.indexOf('prefers-reduced-transparency'),
    );
    expect(css).toContain('blur(var(--gd-blur-mid)) saturate(var(--gd-sat-mid))');
  });
  it('gets blur and tint only from variables of the tuning tokens', () => {
    const v = glassDeckVars('dark');
    expect(v['--gd-blur-near']).toBe('10px');
    expect(v['--gd-g2']).toBe(GLASS_TINTS.dark.g2);
  });
});

describe('no glass surface hard-codes an alpha, a blur or a saturation', () => {
  const dir = fileURLToPath(new URL('.', import.meta.url));
  const tokenFiles = [
    'colors.ts',
    'tuning.ts',
    'shadows.ts',
    'kind-lights.ts',
    'sky-maths.ts',
    'sky-web-css.ts',
    'color-mix.ts',
    'gd-form-tokens.ts',
  ];
  const componentFolders = ['gd-weigh-in-chart', 'gd-status-disc', 'gd-list-row'];
  const componentFiles = componentFolders.flatMap((folder) =>
    readdirSync(`${dir}${folder}`, { recursive: true, encoding: 'utf8' }).map(
      (file) => `${folder}/${file}`,
    ),
  );
  const files = [...readdirSync(dir), ...componentFiles].filter(
    (f) =>
      /\.(ts|tsx)$/.test(f) &&
      !f.includes('.test.') &&
      !tokenFiles.includes(f) &&
      f !== 'doc-tables.ts',
  );
  it.each(files)('%s has no rgba(), blur( px or saturate( literal', (f) => {
    const src = readFileSync(`${dir}${f}`, 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^\s*\/\/.*$/gm, '');
    expect(src).not.toMatch(/rgba\(/);
    expect(src.replaceAll('blur(1px)', '')).not.toMatch(/blur\(\s*\d/); // blur(1px) is the @supports feature test
    expect(src).not.toMatch(/saturate\(\s*[\d.]/);
  });
});
