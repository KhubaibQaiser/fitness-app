import { describe, expect, it, vi } from 'vitest';

// The stylesheet only reads these from the UI package; the real one pulls in react-native.
vi.mock('@gymos/ui', () => ({
  GD_BEZIER: new Proxy({}, { get: () => [0, 0, 1, 1] }),
  GD_MS: new Proxy({}, { get: () => 100 }),
  cssBezier: () => 'linear',
  gdFontFace: () => ({ fontFamily: 'f' }),
  gdSpringCurve: () => ({ points: [0, 1] }),
}));

const { planDeckWebCss } = await import('./plan-deck-web-css');
const { planDeckEditCss } = await import('./plan-deck-edit-css');

describe('the Plan web CSS', () => {
  it('leaves 8 under a well heading that has an action (9.27, B17)', () => {
    expect(planDeckWebCss()).toMatch(/\.gd-well \.hrow\{[^}]*margin-bottom:8px;\}/);
  });
  it('draws no focus box round a title the page moves focus to', () => {
    expect(planDeckEditCss()).toMatch(/\.mt h1:focus[^{]*\{outline:0;\}/);
  });
  it('a field’s placeholder is fainter than its label (O256)', () => {
    expect(planDeckWebCss()).toMatch(/\.ta::placeholder\{color:var\(--gd-placeholder\);\}/);
  });
  it('Add a food and New meal look like Add option while they wait; the building words stay readable', () => {
    const css = planDeckWebCss();
    expect(css).toContain('.gd-pl .add5[aria-disabled=true]{opacity:.45;cursor:default;}');
    expect(css).toContain(
      '.gd-pl .sh-links .lnk[aria-disabled=true]:not([aria-busy=true]){opacity:.45;}',
    );
  });
  it('a red button stays full red while it works, and fades while it waits (9.61)', () => {
    expect(planDeckWebCss()).toContain(
      '.gd-pl .a-no[aria-busy=true]:not([aria-disabled=true]){opacity:1;}',
    );
  });
  it('the focus ring on a dark button is light, as on the other screens', () => {
    expect(planDeckWebCss()).toContain(
      '.gd-pl .a-go:focus-visible{outline-color:var(--gd-on-lens);}',
    );
  });
  it('the main button stays behind an open sheet: top glass is strong enough not to let it through (O549)', () => {
    expect(planDeckWebCss()).not.toMatch(/\.pl-a\{[^}]*(opacity|visibility)/);
  });
  it('option tabs scroll sideways edge to edge in the card, with room for the 44 px touch size (17.6, B19)', () => {
    const css = planDeckWebCss();
    const rule = /\.gd-pl \.tabs\{([^}]*)\}/.exec(css)?.[1] ?? '';
    expect(rule).toContain('overflow-x:auto;');
    expect(rule).toContain('margin:-10px -16px;padding:10px 16px;');
    expect(rule).toContain('max-width:calc(100% + 32px);');
    expect(css).toContain('.gd-pl.rm .tabs{scroll-behavior:auto;}');
  });
  it('reduced motion hides the outgoing stage word instead of leaving it on top (7.10)', () => {
    expect(planDeckWebCss()).toContain('.gd-pl.rm .roll .r-out{display:none;}');
  });
  it('the desktop pane starts where the content starts, beside the full or compact sidebar, and stops at 1,176 px (O346 item 2)', () => {
    const css = planDeckWebCss();
    expect(css).not.toContain('248px');
    // The ground sets `--pl-start` from `useGdContentStart()`: 248, or 96 beside the compact sidebar.
    expect(css).toContain(
      '.gd-pl .pane{inset:16px max(16px,calc(100% - var(--pl-start) - 1176px)) 16px var(--pl-start);}',
    );
  });
  it('v5 (17.2): from 1024 the details go on the right, 300 wide, then 360 from 1280; the meals stay one column', () => {
    const css = planDeckWebCss();
    const desk = css.slice(css.indexOf('@media (min-width:1024px)'));
    expect(desk).toContain('.gd-pl .meals{display:flex;flex-direction:column;');
    expect(desk).toContain(
      '.gd-pl .pg{display:grid;grid-template-columns:minmax(0,1fr) 300px;column-gap:24px;align-items:start;}',
    );
    expect(desk).toContain('.gd-pl .pg>.r-side{grid-column:2;grid-row:1/span 3;margin-top:16px;}');
    const wide = css.slice(css.indexOf('@media (min-width:1280px)'));
    expect(wide).toContain('.gd-pl .pg{grid-template-columns:minmax(0,1fr) 360px;}');
    // Direction A's side-by-side options are gone (tabs, 17.6).
    expect(css).not.toContain('.ops');
    expect(css).not.toContain('repeat(var(--n)');
  });
  it('v5 (17.6, 17.11): the option row and the 12 px slide, which stops under reduced motion', () => {
    const css = planDeckWebCss();
    expect(css).toContain(
      '.gd-pl .sw5{display:flex;flex-direction:row;flex-wrap:wrap;align-items:center;gap:0 16px;min-height:44px;padding-top:4px;}',
    );
    expect(css).toContain('@keyframes gdpl-swr{from{opacity:0;transform:translateX(12px);}}');
    expect(css).toContain('.gd-pl.rm .op.in-r,.gd-pl.rm .op.in-l{animation:none;}');
    const mq = css.slice(css.indexOf('@media (prefers-reduced-motion:reduce)'));
    expect(mq.slice(0, mq.indexOf('}}') + 2)).toContain('.gd-pl .op.in-r,.gd-pl .op.in-l');
  });
  it('the root clips and never scrolls, so focus in a sheet on its way in cannot move the page', () => {
    expect(planDeckWebCss()).toMatch(
      /^\.gd-pl\.gd-pl\{[^}]*position:absolute;inset:0;overflow:clip;/,
    );
  });
  it('the option sheet lets a food name wrap instead of cutting it (O401)', () => {
    const css = planDeckWebCss();
    expect(css).toContain('.gd-pls .it b{font:500 15px/20px f;min-width:0;text-wrap:pretty;}');
    expect(css).not.toContain('text-overflow:ellipsis;white-space:nowrap;}');
  });
  it("a changed amount's plate stays one line tall when the food's name wraps to two (seen on PR 440's pictures)", () => {
    expect(planDeckWebCss()).toMatch(/\.gd-pl \.op \.fa\.ch\{[^}]*align-self:start;/);
  });
  it('under prefers-reduced-motion the rise, the skeleton pulse, the stage dot and the option slide stop (7.10)', () => {
    const css = planDeckWebCss();
    const mq = css.slice(css.indexOf('@media (prefers-reduced-motion:reduce)'));
    expect(mq.slice(0, mq.indexOf('}}') + 2)).toBe(
      '@media (prefers-reduced-motion:reduce){.gd-pl .rise>*,.gd-pl .pl-w.ln,.gd-pl .arrive,.gd-pl .skel i,.gd-pl .stage-l .dot,.gd-pl .op.in-r,.gd-pl .op.in-l{animation:none;}}',
    );
  });
  it('draws the big figures without tabular digits, so no gap opens round the comma (O200)', () => {
    const css = planDeckWebCss();
    expect(/\.num\{font:650[^}]*\}/.exec(css)?.[0]).not.toContain('tabular-nums');
    expect(/\.tot b\{[^}]*\}/.exec(css)?.[0]).not.toContain('tabular-nums');
  });
});
