import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GD_SCREEN_SCROLL_GUTTER, gdScreenScrollWebCss } from './gd-screen-scroll-web-css';

const rules = gdScreenScrollWebCss()
  .replace(/@media[^{]*\{/g, '')
  .split('}')
  .map((r) => r.trim())
  .filter((r) => r.includes('{'));
const rule = (pick: (selector: string) => boolean) =>
  rules.filter((r) => pick(r.slice(0, r.indexOf('{'))));
const selectorOf = (r: string) => r.slice(0, r.indexOf('{'));

describe('the shared screen scroller: square at all times', () => {
  it('is square', () => {
    const base = rule((s) => s === '[data-gd-scroll][data-gd-scroll]');
    expect(base).toHaveLength(1);
    expect(base[0]).toContain('border-radius:0;');
    for (const r of rules) expect(r.replace('border-radius:0;', '')).not.toMatch(/radius/);
  });

  it('changes nothing on the scroller from a state attribute, so iOS momentum is not ended (B11)', () => {
    expect(gdScreenScrollWebCss()).not.toMatch(/data-gd-pin/);
    // Only the foot and wide attributes select; both are fixed at mount, and neither sets a property on the scroller itself except wide's gutter margins.
    for (const r of rules) expect(selectorOf(r)).not.toMatch(/\[data-gd-(?!scroll|wide)/);
  });

  it('keeps the wide scroller reaching into the gutters and padding back (9.43 shadows)', () => {
    const G = GD_SCREEN_SCROLL_GUTTER;
    const [wide] = rule((s) => s.endsWith('[data-gd-wide]'));
    expect(wide).toContain(`margin-left:-${G}px;margin-right:-${G}px;`);
    const [pad] = rule((s) => s.endsWith('[data-gd-wide]>*'));
    expect(pad).toContain(`padding-left:${G}px;padding-right:${G}px;`);
  });

  it('scrolls a focused button clear of the dock on a screen with no foot of its own (WCAG 2.4.11, C43)', () => {
    const css = gdScreenScrollWebCss();
    expect(css).toContain(
      '[data-gd-scroll=none]{scroll-padding-bottom:calc(env(safe-area-inset-bottom,0px) + 84px);}',
    );
    expect(css).toMatch(
      /@media \(min-width:1024px\)\{[^@]*\[data-gd-scroll=none\]\{scroll-padding-bottom:0;\}/,
    );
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

  it('stops a focused control above the dock, and at the edge from 1024 (WCAG 2.4.11, C43)', () => {
    const css = gdScreenScrollWebCss();
    expect(css).toContain(
      '[data-gd-scroll=dock]{scroll-padding-bottom:calc(env(safe-area-inset-bottom,0px) + 84px);}',
    );
    expect(css).toMatch(
      /@media \(min-width:1024px\)\{[^@]*\[data-gd-scroll=dock\]\{scroll-padding-bottom:0;\}/,
    );
  });

  it('takes no style and forwards only the props it names, so nothing can round it', () => {
    const source = readFileSync(new URL('./gd-screen-scroll.tsx', import.meta.url), 'utf8');
    expect(source).not.toMatch(/\|\s*'style'/);
    expect(source).not.toMatch(/\bstyle=\{/);
    expect(source, 'no rest spread: a style could ride in it at runtime').not.toMatch(/\.\.\.rest/);
  });
});
