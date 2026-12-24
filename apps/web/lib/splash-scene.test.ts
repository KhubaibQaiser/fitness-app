import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const MOTION = /@media \(prefers-reduced-motion:no-preference\)\{(?:[^{}]*\{[^{}]*\})*\}/;

describe('the splash scene picture (app-icon design.md 6)', () => {
  it.each(['light', 'dark'])('moves in the %s theme only when motion is welcome', (theme) => {
    const svg = readFileSync(
      new URL(`../public/splash-scene-${theme}.svg`, import.meta.url),
      'utf8',
    );
    expect(MOTION.exec(svg)?.[0]).toContain('animation:');
    expect(svg.replace(MOTION, '')).not.toContain('animation');
  });
});
