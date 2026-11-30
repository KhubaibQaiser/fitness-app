import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { deriveBrandTheme } from '../tokens/brand-theme';
import { contrast } from '../tokens/contrast';
import { themes } from '../tokens/floodlight.generated';
import { COMPILED_BRAND, tenantBrandCss, tenantThemeKeys } from './tenant-brand';

/**
 * The web keyboard focus ring (F1r addendum 1, rulings O79): apps/web/app/globals.css draws it for every
 * focusable element, so its colour must come from the theme and the tenant's brand, not a hex.
 */
const globals = readFileSync(
  new URL('../../../../apps/web/app/globals.css', import.meta.url),
  'utf8',
);
const declarations = (selector: string) =>
  globals.split(`${selector} {`)[1]?.split('}')[0]?.replace(/\s+/g, ' ') ?? '';

const MODES = ['light', 'dark'] as const;
const TENANTS = {
  pilot: '#1D4ED8',
  rose: '#E11D48',
  sunflower: '#FACC15',
  green: '#16A34A',
  teal: '#0F766E',
  blush: '#F9A8D4',
  black: '#111111',
  orange: '#F97316',
} as const;

/**
 * The colour the global rule paints the ring with, for a page in `mode` under `brand`. The root always carries
 * `data-theme` (the layout sets a forced mode, the first-paint script the resolved one).
 */
const ringColour = (mode: 'light' | 'dark', brand: string) => {
  const base = declarations('*:focus-visible');
  const darkOverride = declarations("html[data-theme='dark'] *:focus-visible");
  const colour =
    mode === 'dark' && darkOverride.includes('outline-color')
      ? (/outline-color: ([^;]+);/.exec(darkOverride)?.[1] ?? '')
      : (/outline: 2px solid ([^;]+);/.exec(base)?.[1] ?? '');
  if (colour === 'var(--focusRing)')
    return tenantThemeKeys(deriveBrandTheme(brand), mode).focusRing ?? '';
  return colour.toUpperCase();
};

describe('the web focus ring', () => {
  it('is 2px with a 2px offset, drawn from the theme focus variable', () => {
    expect(declarations('*:focus-visible')).toContain('outline: 2px solid var(--focusRing);');
    expect(declarations('*:focus-visible')).toContain('outline-offset: 2px;');
    expect(globals).not.toMatch(/focus-visible \{[^}]*#[0-9a-f]{3,6}/i);
  });

  it('follows the theme in light and dark', () => {
    const [light, dark] = MODES.map((mode) => ringColour(mode, COMPILED_BRAND));
    expect(light).toBe(deriveBrandTheme(COMPILED_BRAND).modes.light.text);
    expect(dark).toBe(deriveBrandTheme(COMPILED_BRAND).modes.dark.text);
    expect(light).not.toBe(dark);
  });

  it('follows a tenant brand applied at runtime', () => {
    const css = tenantBrandCss(deriveBrandTheme(TENANTS.sunflower));
    for (const mode of MODES) {
      const ring = ringColour(mode, TENANTS.sunflower);
      expect(ring).toBe(deriveBrandTheme(TENANTS.sunflower).modes[mode].text);
      expect(css).toContain(`--focusRing:${ring} !important;`);
    }
  });

  it.each(
    Object.entries(TENANTS).flatMap(([name, hex]) =>
      MODES.map((mode) => [name, hex, mode] as const),
    ),
  )('%s %s in %s: meets 3:1 on every surface it sits on', (_, hex, mode) => {
    const ring = ringColour(mode, hex);
    const t = themes[mode];
    const wash = tenantThemeKeys(deriveBrandTheme(hex), mode).actionWash ?? '';
    for (const [surface, bg] of Object.entries({
      canvas: t.bgCanvas,
      surface: t.bgSurface,
      raised: t.bgRaised,
      field: t.bgField,
      wash,
    }))
      expect(contrast(ring, bg), `ring ${ring} on ${surface} ${bg}`).toBeGreaterThanOrEqual(3);
  });
});
