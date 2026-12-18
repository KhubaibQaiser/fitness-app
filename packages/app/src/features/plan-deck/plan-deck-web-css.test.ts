import { describe, expect, it, vi } from 'vitest';

// The stylesheet only reads these from the UI package; the real one pulls in react-native.
vi.mock('@gymos/ui', () => ({
  GD_BEZIER: new Proxy({}, { get: () => [0, 0, 1, 1] }),
  GD_MS: new Proxy({}, { get: () => 100 }),
  cssBezier: () => 'linear',
  gdFontFace: () => ({ fontFamily: 'f' }),
}));

const { planDeckWebCss } = await import('./plan-deck-web-css');

describe('the Plan web CSS', () => {
  it('reduced motion hides the outgoing stage word instead of leaving it on top (7.10)', () => {
    expect(planDeckWebCss()).toContain('.gd-pl.rm .roll .r-out{display:none;}');
  });
  it('the desktop pane stops at the drawn 1,176 px and leaves the rest to the sky (O346 item 2)', () => {
    expect(planDeckWebCss()).toContain('max(16px,calc(100% - 1424px))');
  });
  it("direction A (O401): from 1024 the meals stack in one column and a meal's options sit side by side", () => {
    const css = planDeckWebCss();
    const desk = css.slice(css.indexOf('@media (min-width:1024px)'));
    expect(desk).toContain('.gd-pl .meals{display:flex;flex-direction:column;');
    expect(desk).toContain(
      '.gd-pl .ops{display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));}',
    );
    expect(desk).not.toContain('repeat(2,minmax(0,1fr))');
  });
  it('the option sheet lets a food name wrap instead of cutting it (O401)', () => {
    const css = planDeckWebCss();
    expect(css).toContain(
      '.gd-pls .it b{font-weight:500;font-size:15px;line-height:20px;min-width:0;text-wrap:pretty;}',
    );
    expect(css).not.toContain('text-overflow:ellipsis;white-space:nowrap;}');
  });
  it("a changed amount's plate stays one line tall when the food's name wraps to two (seen on PR 440's pictures)", () => {
    expect(planDeckWebCss()).toMatch(/\.gd-pl \.op \.fa\.ch\{[^}]*align-self:start;/);
  });
  it('under prefers-reduced-motion the rise, the skeleton pulse and the stage dot stop (7.10)', () => {
    const css = planDeckWebCss();
    const mq = css.slice(css.indexOf('@media (prefers-reduced-motion:reduce)'));
    expect(mq.slice(0, mq.indexOf('}}') + 2)).toBe(
      '@media (prefers-reduced-motion:reduce){.gd-pl .rise>*,.gd-pl .skel i,.gd-pl .stage-l .dot{animation:none;}}',
    );
  });
});
