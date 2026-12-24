import { describe, expect, it } from 'vitest';
import { GLASS_DECK_COLORS } from './colors';
import { designDoc } from './doc-tables';
import { gdWellShadowCss, gdWellShadowNative } from './gd-form-look';
import { gdFormWebCss } from './gd-form-web-css';

describe('field well shadow (doc 9.11)', () => {
  it('is the doc string with the tokens in', () => {
    expect(designDoc()).toContain(
      'inset 0 2px 4px -1px well-sh, inset 0 -1px 0 well-lo, 0 1px 0 well-lip',
    );
    const c = GLASS_DECK_COLORS.light;
    expect(gdWellShadowCss('light')).toBe(
      `inset 0 2px 4px -1px ${c.wellSh}, inset 0 -1px 0 ${c.wellLo}, 0 1px 0 ${c.wellLip}`,
    );
  });
  it('the error edge is an `inset 0 0 0 1px` layer on top of the well shadow', () => {
    expect(designDoc()).toContain('`inset 0 0 0 1px` of `flag` mixed 62% with transparent');
    expect(gdWellShadowCss('dark', 'E').startsWith('inset 0 0 0 1px E, inset 0 2px')).toBe(true);
  });
  it('native has the same three layers, then the edge and the 2 px focus ring on top', () => {
    expect(gdWellShadowNative('light')).toHaveLength(3);
    const all = gdWellShadowNative('light', { edge: 'E', focusRing: 'F' });
    expect(all).toHaveLength(5);
    expect(all[0]).toMatchObject({ color: 'F', spreadDistance: 2, inset: true });
    expect(all[1]).toMatchObject({ color: 'E', spreadDistance: 1, inset: true });
  });
});

describe('the form stylesheet (web motion)', () => {
  const css = gdFormWebCss();
  it('carries the doc timings', () => {
    expect(css).toContain('stroke-dashoffset 240ms cubic-bezier(0.16,1,0.3,1)}');
    expect(css).toContain('gd-blink 1100ms steps(1) infinite');
    expect(css).toContain('gd-sweep 1100ms cubic-bezier(0.4,0,0.2,1) infinite');
    expect(css).toContain('translateX(-110%)');
    expect(css).toContain('translateX(290%)');
    expect(css).toContain('stroke-dashoffset 240ms cubic-bezier(0.16,1,0.3,1) 140ms');
  });
  it('turns every animation off under reduced motion', () => {
    expect(css).toContain('.gd-rm.gd-caret{animation:none}');
    expect(css).toContain('.gd-rm.gd-reveal-slash{transition:none}');
  });
  it('under reduced motion the well eases its fill and shadow only: the focus ring cuts in (9.11, 10.6)', () => {
    // The app's reduced-motion rule lets every outline colour fade; the ring's resting colour is black, so it would fade in from black.
    expect(gdFormWebCss()).toContain('transition-property:background-color,box-shadow!important');
  });
});

describe('a field input over an autofill colour (9.11, B20)', () => {
  it('eases only its error edge, so the focus ring cuts in, reduced motion included', () => {
    const css = gdFormWebCss();
    expect(css).toMatch(/\.gd-field-ease input\{transition:box-shadow \d+ms [^}]*\}/);
    expect(css).toMatch(
      /\.gd-rm\.gd-field-ease input\{[^}]*transition-property:box-shadow!important\}/,
    );
  });
});
