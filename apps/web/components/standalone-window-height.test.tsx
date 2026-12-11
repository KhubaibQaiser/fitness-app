import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// iOS lays a translucent-status-bar home-screen app out one status bar short, so 100dvh leaves a bare bottom strip (B9).
describe('standalone full-window height', () => {
  const css = readFileSync(join(__dirname, '../app/globals.css'), 'utf8');
  it('sizes every full-window frame to 100vh when installed', () => {
    expect(css).toMatch(
      /@media \(display-mode: standalone\)\s*\{\s*\.gd-window-h\s*\{\s*height: 100vh !important;/,
    );
  });
  it('is worn by the shell, auth and signed-out not-found frames', () => {
    const root = join(__dirname, '../../../packages/app/src/features');
    for (const f of [
      'shell/shell-frame.tsx',
      'auth/auth-frame.tsx',
      'not-found/not-found-deck-screen.tsx',
    ]) {
      expect(readFileSync(join(root, f), 'utf8')).toContain('gd-window-h');
    }
  });
});
