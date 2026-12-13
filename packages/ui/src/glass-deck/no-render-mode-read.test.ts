import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * ADR-0028 W1b-1: nothing the Glass Deck web files paint reads the theme mode in JavaScript, so a boundary that
 * hydrates after the theme flips matches the static HTML. Colour comes from `--gd-*` variables keyed on
 * `html.t_dark`. Native files (`*.native.*`) keep the hook: native has no hydration.
 */
const dir = import.meta.dirname;
const MODE_READ = /\b(useGlassDeckMode|useThemeMode|useThemeName)\b|data-gd-mode|gdRow:\s*mode/;
const webSources = readdirSync(dir).filter(
  (f) =>
    /\.tsx?$/.test(f) &&
    !/\.(native|test)\./.test(f) &&
    // Defines the hook the native colours file wraps; web files must not call it.
    f !== 'use-glass-deck-mode.ts' &&
    // Emits the `[data-gd-mode]` selectors that later folders still need (removed by the last W1b PR).
    f !== 'web-vars.ts',
);

describe('Glass Deck web files do not read the theme mode during render', () => {
  it('finds the web sources', () => {
    expect(webSources.length).toBeGreaterThan(50);
  });
  it.each(webSources)('%s', (file) => {
    expect(readFileSync(join(dir, file), 'utf8')).not.toMatch(MODE_READ);
  });
});
