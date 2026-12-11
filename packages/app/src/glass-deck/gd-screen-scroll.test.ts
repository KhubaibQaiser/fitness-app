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

describe('the shared screen scroller (O314)', () => {
  it('is never rounded unless it is the wide scroller', () => {
    const base = rule((s) => s === '[data-gd-scroll][data-gd-scroll]');
    expect(base).toHaveLength(1);
    expect(base[0]).toContain('border-radius:0;');
    for (const r of rules.filter((x) => /radius:(?!0;)/.test(x)))
      expect(r.slice(0, r.indexOf('{'))).toMatch(/\[data-gd-wide\]$/);
  });

  it('widens by the gutter and pads its content back by the same gutter where it rounds', () => {
    const G = GD_SCREEN_SCROLL_GUTTER;
    const [wide] = rule((s) => s.endsWith('[data-gd-wide]'));
    expect(wide).toContain(`margin-left:-${G}px;margin-right:-${G}px;`);
    expect(wide).toContain('border-radius:44px 44px 0 0;');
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

  it('takes no style, so a screen cannot round it', () => {
    const source = readFileSync(new URL('./gd-screen-scroll.tsx', import.meta.url), 'utf8');
    expect(source).not.toMatch(/\|\s*'style'/);
    expect(source).not.toMatch(/\bstyle=\{/);
  });
});
