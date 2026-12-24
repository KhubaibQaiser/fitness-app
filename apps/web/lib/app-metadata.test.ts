import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { GLASS_DECK_COLORS } from '@gymos/ui/glass-deck-colors';
import manifest from '../app/manifest';
import robots from '../app/robots';

const file = (path: string) => readFileSync(fileURLToPath(new URL(`../${path}`, import.meta.url)));
const pngWidth = (path: string) => file(path).readUInt32BE(16);

describe('the app icon and crawler files', () => {
  it('ships each icon at its size', () => {
    expect(pngWidth('public/icon-512.png')).toBe(512);
    expect(pngWidth('public/icon-192.png')).toBe(192);
    expect(pngWidth('app/apple-icon.png')).toBe(180);
    expect(pngWidth('app/icon.png')).toBe(48);
  });

  it('ships a favicon.ico holding the three tab sizes', () => {
    const ico = file('app/favicon.ico');
    const sizes = Array.from({ length: ico.readUInt16LE(4) }, (_, i) => ico[6 + 16 * i]);
    expect(sizes).toEqual([16, 32, 48]);
  });

  it('gives the manifest the sky floor and an Android crop entry for each size', () => {
    const { background_color, theme_color, icons = [] } = manifest();
    expect([background_color, theme_color]).toEqual([
      GLASS_DECK_COLORS.dark.base,
      GLASS_DECK_COLORS.dark.base,
    ]);
    expect(icons.map((icon) => `${icon.sizes} ${icon.purpose}`)).toEqual([
      '192x192 any',
      '512x512 any',
      '192x192 maskable',
      '512x512 maskable',
    ]);
  });

  it('paints the first frame in the sky floor of each theme', () => {
    const css = file('app/globals.css').toString();
    const painted = [...css.matchAll(/background: (#[0-9a-f]{6});/g)].map((match) => match[1]);
    const { light, dark } = GLASS_DECK_COLORS;
    expect(painted).toEqual([light.base, dark.base, light.base, dark.base]);
  });

  it('lets crawlers read the noindex of the coach pages', () => {
    expect(robots()).toEqual({ rules: { userAgent: '*', allow: '/' } });
  });
});
