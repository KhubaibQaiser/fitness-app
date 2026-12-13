import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * ADR-0028 W1b: nothing the Glass Deck web files paint reads the theme mode in JavaScript, so a boundary that
 * hydrates after the theme flips matches the static HTML. Colour comes from `--gd-*` variables keyed on
 * `html.t_dark`. Native files (`*.native.*`) keep the hook: native has no hydration. W1b-1 covers this folder,
 * W1b-2 `packages/app/src/glass-deck` (its subfolders too), W1b-3 the five web feature folders.
 */
const ui = import.meta.dirname;
const app = join(ui, '../../../app/src/glass-deck');
const features = join(ui, '../../../app/src/features');
// A mode read, or the mode written into an attribute the stylesheets select on (`data-gd-nav=${mode}`).
const MODE_READ =
  /\b(useGlassDeckMode|useThemeMode|useThemeName)\b|data-gd-mode|\bgd(Row|Nav|Seg|ButtonRing):\s*mode\b|data-gd-(nav|seg|button-ring)=/;
// The feature folders have no mode to pass: a colour by mode there is a render-time read (`GLASS_DECK_COLORS[m.theme]`).
const COLOUR_BY_MODE = /GLASS_DECK_COLORS\[/;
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
  ['packages/app/src/features/client-page', join(features, 'client-page'), 20],
  ['packages/app/src/features/check-in-deck', join(features, 'check-in-deck'), 20],
  ['packages/app/src/features/tools-deck', join(features, 'tools-deck'), 15],
  ['packages/app/src/features/account', join(features, 'account'), 10],
  ['packages/app/src/features/clients', join(features, 'clients'), 20],
] as const)('%s web files do not read the theme mode during render', (_name, dir, least) => {
  const files = webSources(dir);
  it('finds the web sources', () => {
    expect(files.length).toBeGreaterThan(least);
  });
  it.each(files)('%s', (file) => {
    const text = readFileSync(join(dir, file), 'utf8');
    // The account screen shows the theme *preference* (System, Light, Dark) as the picker's selected option. It
    // draws after the first client frame, so it is not in the server HTML and cannot mismatch.
    const code = file === 'use-account-screen.ts' ? text.replaceAll('useThemeMode', '') : text;
    expect(code).not.toMatch(MODE_READ);
    if (dir.startsWith(features)) expect(code).not.toMatch(COLOUR_BY_MODE);
  });
});
