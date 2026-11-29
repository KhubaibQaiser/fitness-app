import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  cssEasing,
  duration,
  motionCssVariables,
  reducedMotionCssVariables,
  staggerDelay,
} from './tokens';

const css = readFileSync(new URL('../../../../apps/web/app/globals.css', import.meta.url), 'utf8');

const declarations = (block: string): Record<string, string> =>
  Object.fromEntries(
    [...block.matchAll(/(--motion-[\w-]+)\s*:\s*([^;]+);/g)].map((match): [string, string] => [
      match[1] ?? '',
      match[2]?.trim() ?? '',
    ]),
  );

const REDUCED = /@media \(prefers-reduced-motion: reduce\)\s*\{\s*:root\s*\{([^}]*)\}/;

describe('motion tokens and the web CSS variables', () => {
  it('declares every token on :root with the same value', () => {
    const root = [...css.matchAll(/(?:^|\n):root\s*\{([^}]*)\}/g)].find((match) =>
      match[1]?.includes('--motion-'),
    );
    expect(root, 'a :root block with --motion-* variables').toBeDefined();
    expect(declarations(root?.[1] ?? '')).toEqual(motionCssVariables());
  });

  it('overrides movement per token under reduced motion instead of a global rule', () => {
    const reduced = REDUCED.exec(css);
    expect(reduced, 'a reduced-motion :root block').not.toBeNull();
    expect(declarations(reduced?.[1] ?? '')).toEqual(reducedMotionCssVariables());
    expect(css).not.toContain('0.01ms');
    expect(css.match(/prefers-reduced-motion/g)).toHaveLength(1);
  });

  it('keeps opacity and colour at a 120 ms fade, and zero movement, when reduced', () => {
    const reduced = reducedMotionCssVariables();
    expect(reduced['--motion-duration-base']).toBe(`${duration.reducedFade}ms`);
    expect(reduced['--motion-distance-rise']).toBe('0px');
    expect(reduced['--motion-press-scale-button']).toBe('1');
  });
});

describe('motion helpers', () => {
  it('writes easings as CSS cubic-bezier curves', () => {
    expect(cssEasing('ink')).toBe('cubic-bezier(0.16, 1, 0.3, 1)');
  });

  it('staggers 30 ms per item and stops after five steps', () => {
    expect([0, 1, 4, 5, 6, 40, -2].map(staggerDelay)).toEqual([0, 30, 120, 150, 150, 150, 0]);
  });
});
