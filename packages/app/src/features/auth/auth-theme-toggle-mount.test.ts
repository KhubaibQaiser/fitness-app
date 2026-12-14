import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The theme toggle reads the theme mode while drawing and is allowlisted for it (no-render-mode-read.allowlist.ts)
 * only because it is never in the server HTML: the stage draws the sky alone until its first client render has
 * set the load phase. This keeps that true: the early return stays above the toggle.
 */
describe('the auth theme toggle mounts only after the sky-only first render', () => {
  const stage = readFileSync(join(import.meta.dirname, 'auth-stage.tsx'), 'utf8');
  it('returns the bare frame while the load phase is null, before the toggle is drawn', () => {
    const early = stage.indexOf('a.load.phase === null');
    expect(early).toBeGreaterThan(-1);
    expect(stage.indexOf('<AuthThemeToggle')).toBeGreaterThan(early);
  });
  it('draws nothing inside that bare frame', () => {
    expect(stage).toContain('<AuthFrame>{null}</AuthFrame>');
  });
});
