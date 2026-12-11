import { readFileSync } from 'node:fs';
import type { ComponentProps } from 'react';
import { describe, expect, it } from 'vitest';
import type { GdScreenScroll } from './gd-screen-scroll';
import {
  GD_SCREEN_SCROLL_GUTTER,
  GD_SCREEN_SCROLL_PIN_RADII,
  gdScreenScrollWebCss,
} from './gd-screen-scroll-web-css';

const rules = gdScreenScrollWebCss()
  .replace(/@media[^{]*\{/g, '')
  .split('}')
  .map((r) => r.trim())
  .filter((r) => r.includes('{'));
const rule = (pick: (selector: string) => boolean) =>
  rules.filter((r) => pick(r.slice(0, r.indexOf('{'))));
const selectorOf = (r: string) => r.slice(0, r.indexOf('{'));

describe('the shared screen scroller: square at rest, rounded only while pinned', () => {
  it('is square at rest', () => {
    const base = rule((s) => s === '[data-gd-scroll][data-gd-scroll]');
    expect(base).toHaveLength(1);
    expect(base[0]).toContain('border-radius:0;');
  });

  it('rounds only through the pinned rule, never the wide scroller', () => {
    for (const r of rules.filter((x) => /radius:(?!0;)/.test(x)))
      expect(selectorOf(r)).toMatch(/\[data-gd-pin="\d+"\]$/);
    for (const r of rule((s) => s.includes('[data-gd-wide]'))) expect(r).not.toMatch(/radius/);
  });

  it.each(GD_SCREEN_SCROLL_PIN_RADII)(
    'while pinned under a %i plate takes that radius on its top corners only',
    (radius) => {
      const [pin] = rule((s) => s.endsWith(`[data-gd-pin="${radius}"]`));
      expect(pin).toContain(`border-radius:${radius}px ${radius}px 0 0;`);
    },
  );

  it('switches its corners as a cut, so the switch cannot be seen mid-way', () => {
    expect(gdScreenScrollWebCss()).not.toMatch(/transition/);
  });

  it('keeps the wide scroller reaching into the gutters and padding back (9.43 shadows)', () => {
    const G = GD_SCREEN_SCROLL_GUTTER;
    const [wide] = rule((s) => s.endsWith('[data-gd-wide]'));
    expect(wide).toContain(`margin-left:-${G}px;margin-right:-${G}px;`);
    const [pad] = rule((s) => s.endsWith('[data-gd-wide]>*'));
    expect(pad).toContain(`padding-left:${G}px;padding-right:${G}px;`);
  });

  it('hides its bar, keeps its overscroll and clears the dock on the phone, 24 from 1024', () => {
    const css = gdScreenScrollWebCss();
    expect(css).toContain('overscroll-behavior:contain;scrollbar-width:none;');
    expect(css).toContain('::-webkit-scrollbar{display:none;}');
    expect(css).toContain(
      '[data-gd-scroll=dock]>*{padding-bottom:calc(env(safe-area-inset-bottom,0px) + 96px);}',
    );
    expect(css).toMatch(
      /@media \(min-width:1024px\)\{[^@]*\[data-gd-scroll=dock\]>\*\{padding-bottom:24px;\}/,
    );
  });

  it('takes no style and forwards only the props it names, so nothing can round it', () => {
    const source = readFileSync(new URL('./gd-screen-scroll.tsx', import.meta.url), 'utf8');
    expect(source).not.toMatch(/\|\s*'style'/);
    expect(source).not.toMatch(/\bstyle=\{/);
    expect(source, 'no rest spread: a style could ride in it at runtime').not.toMatch(/\.\.\.rest/);
  });
});

type Props = ComponentProps<typeof GdScreenScroll>;

describe('the scroller prop type (checked by typecheck)', () => {
  it('forbids pinned with wide, a pin without its radius and a radius no plate has', () => {
    const shapes: Props[] = [
      // @ts-expect-error pinned with wide: its corner would not sit on the plate's
      { children: null, wide: true, pinned: true, pinRadius: 24 },
      // @ts-expect-error pinned without its radius
      { children: null, pinned: true },
      // @ts-expect-error a radius the plates do not have
      { children: null, pinned: true, pinRadius: 44 },
      { children: null, pinned: false, pinRadius: 28 },
    ];
    expect(shapes).toHaveLength(4);
  });
});
