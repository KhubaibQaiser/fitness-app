import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { GLASS_DECK_COLORS } from '../../../packages/ui/src/glass-deck/colors';

const app = (file: string) => readFileSync(join(__dirname, '../app', file), 'utf8');
const { light, dark } = GLASS_DECK_COLORS;

// ADR-0025 (B9): whatever Safari's bars, the rubber band or the installed status bar reveal is the sky's base.
describe('the window fill matches the sky', () => {
  it('paints html and body in the sky base per theme', () => {
    const css = app('globals.css');
    expect(css).toMatch(new RegExp(`html,\\s*body \\{[^}]*background: ${light.base};`));
    expect(css).toMatch(
      new RegExp(`html\\[data-theme='dark'\\] body \\{[^}]*background: ${dark.base};`),
    );
    expect(css).toMatch(
      new RegExp(`html:not\\(\\[data-theme\\]\\) body \\{[^}]*background: ${dark.base};`),
    );
  });

  it('gives the theme colour and the manifest the same colours', () => {
    const layout = app('layout.tsx');
    expect(layout).toContain(`media: '(prefers-color-scheme: light)', color: '${light.base}'`);
    expect(layout).toContain(`media: '(prefers-color-scheme: dark)', color: '${dark.base}'`);
    const manifest = app('manifest.ts');
    expect(manifest).toContain(`background_color: '${light.base}'`);
    expect(manifest).toContain(`theme_color: '${light.base}'`);
  });

  it('runs the installed app under a translucent status bar, full height there', () => {
    expect(app('layout.tsx')).toContain("statusBarStyle: 'black-translucent'");
    expect(app('globals.css')).toMatch(
      /@media \(display-mode: standalone\) \{\s*:root \{\s*--gd-window-h: 100vh;/,
    );
  });

  it('turns off pull-to-refresh on phone web, but not on iOS, where it would stop the rubber band', () => {
    expect(app('globals.css')).toMatch(
      /@media \(max-width: 1023\.98px\) \{\s*@supports not \(-webkit-touch-callout: none\) \{\s*html \{\s*overscroll-behavior-y: contain;/,
    );
  });
});
