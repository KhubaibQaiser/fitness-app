import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * ADR-0028 W1b: nothing the Glass Deck web files paint reads the theme mode in JavaScript, so a boundary that
 * hydrates after the theme flips matches the static HTML. Colour comes from `--gd-*` variables keyed on
 * `html.t_dark`. Native files (`*.native.*`) keep the hook: native has no hydration. W1b-1 covers this folder,
 * W1b-2 `packages/app/src/glass-deck` (its subfolders too).
 */
const ui = import.meta.dirname;
const app = join(ui, '../../../app/src/glass-deck');
// A mode read, or the mode written into an attribute the stylesheets select on (`data-gd-nav=${mode}`).
const MODE_READ =
  /\b(useGlassDeckMode|useThemeMode|useThemeName)\b|data-gd-mode|\bgd(Row|Nav|Seg|ButtonRing):\s*mode\b|data-gd-(nav|seg|button-ring)=/;
const webSources = (dir: string) =>
  readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter(
    (f) =>
      /\.tsx?$/.test(f) &&
      !/\.(native|test)\./.test(f) &&
      // Defines the hook the native colours file wraps; web files must not call it.
      f !== 'use-glass-deck-mode.ts' &&
      // Emits the `[data-gd-mode]` selectors that later folders still need (removed by the last W1b PR).
      f !== 'web-vars.ts',
  );

describe.each([
  ['packages/ui/src/glass-deck', ui, 50],
  ['packages/app/src/glass-deck', app, 50],
] as const)('%s web files do not read the theme mode during render', (_name, dir, least) => {
  const files = webSources(dir);
  it('finds the web sources', () => {
    expect(files.length).toBeGreaterThan(least);
  });
  it.each(files)('%s', (file) => {
    expect(readFileSync(join(dir, file), 'utf8')).not.toMatch(MODE_READ);
  });
});
