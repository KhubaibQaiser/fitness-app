import { describe, expect, it } from 'vitest';
import { glassWebCss } from './web-css';

const css = glassWebCss((key) => `var(--${key})`);

/** The body of the first at-rule whose prelude starts with `prelude`. */
const block = (prelude: string) => {
  const start = css.indexOf(prelude);
  if (start < 0) throw new Error(`No ${prelude} block`);
  let depth = 0;
  for (let i = css.indexOf('{', start); i < css.length; i++) {
    if (css[i] === '{') depth++;
    if (css[i] === '}' && --depth === 0) return css.slice(start, i + 1);
  }
  throw new Error(`Unclosed ${prelude} block`);
};

describe('web glass rules (F3 requirement 1)', () => {
  it('blurs with backdrop-filter and its -webkit- twin at the per-mode tokens', () => {
    for (const saturate of ['1.6', '1.3']) {
      const filter = `blur(20px) saturate(${saturate})`;
      expect(css).toContain(`-webkit-backdrop-filter:${filter};backdrop-filter:${filter};`);
    }
  });

  it('keys dark on the <html> theme class with no added specificity, and nothing on an attribute', () => {
    expect(css).not.toContain('data-glass-mode');
    expect(css).toContain(':where(html.t_dark) .gymos-glass{--gymos-glass-highlight:');
    expect(css).toContain(':where(html.t_dark) .gymos-glass[data-glass-tier="sheet"]{');
    // Light first, dark after it, and both before every fallback, so the fallbacks win as before.
    const light = css.indexOf('.gymos-glass{--gymos-glass-highlight:');
    expect(light).toBeGreaterThan(-1);
    expect(css.indexOf(':where(html.t_dark) .gymos-glass{')).toBeGreaterThan(light);
    expect(css.indexOf('[data-glass-look="solid"]')).toBeGreaterThan(
      css.lastIndexOf(':where(html.t_dark) .gymos-glass[data-glass-tier="sheet"]'),
    );
  });

  it('caps the sheet at 20 px on phones and uses its 32 px token from 744 px', () => {
    const wide = block('@media (min-width:744px)');
    expect(wide).toContain('[data-glass-tier="sheet"]');
    expect(wide).toContain('blur(32px)');
    expect(css.slice(0, css.indexOf('@media (min-width:744px)'))).not.toContain('blur(32px)');
  });

  it('adds the noise texture and drops it in every fallback', () => {
    expect(css).toContain('feTurbulence');
    expect(css).toContain('opacity:var(--gymos-glass-noise)');
    expect(block('@media (prefers-reduced-transparency:reduce)')).toContain(
      '::after{display:none;}',
    );
  });

  it.each([
    '@supports not ((backdrop-filter:blur(1px)) or (-webkit-backdrop-filter:blur(1px)))',
    '@media (prefers-reduced-transparency:reduce)',
  ])('%s switches to the solid glass.fallback with border.subtle edges', (prelude) => {
    const rules = block(prelude);
    expect(rules).toContain('background-color:var(--glassFallback)');
    expect(rules).toContain('backdrop-filter:none');
    expect(rules).toContain('box-shadow:0 0 0 1px var(--borderSubtle)');
    expect(rules).not.toContain('glassChrome');
  });

  it('turns prefers-contrast: more solid with border.controlStrong edges, after every other fallback', () => {
    const rules = block('@media (prefers-contrast:more)');
    expect(rules).toContain('background-color:var(--glassFallback)');
    expect(rules).toContain('box-shadow:0 0 0 1px var(--borderControlStrong)');
    expect(rules).not.toContain('borderSubtle');
    expect(css.indexOf('@media (prefers-contrast:more)')).toBeGreaterThan(
      css.indexOf('@media (prefers-reduced-transparency:reduce)'),
    );
  });

  it('follows the data-glass-look the surface sets (Solid bars, the layer budget)', () => {
    expect(css).toContain(
      '[data-glass-look="solid"].gymos-glass[data-glass-tier="chrome"]{background-color:var(--glassFallback)',
    );
    expect(css).toContain(
      '[data-glass-look="contrast"].gymos-glass[data-glass-tier="sheet"]{background-color:var(--glassFallback);-webkit-backdrop-filter:none;backdrop-filter:none;box-shadow:0 0 0 1px var(--borderControlStrong)',
    );
  });

  it('keeps the palette scrim a dimming scrim in the fallbacks', () => {
    expect(block('@media (prefers-reduced-transparency:reduce)')).toContain(
      '.gymos-glass[data-glass-tier="scrim"]{background-color:var(--scrim);-webkit-backdrop-filter:none;backdrop-filter:none;box-shadow:none;}',
    );
  });

  it('gives focus on glass the ring with a 2 px surface halo', () => {
    expect(css).toContain(
      ':root .gymos-glass :focus-visible{outline:2px solid var(--focusRing);outline-offset:2px;box-shadow:0 0 0 2px var(--bgSurface);}',
    );
  });
});
