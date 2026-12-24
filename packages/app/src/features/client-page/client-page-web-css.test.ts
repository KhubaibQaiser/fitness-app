import { describe, expect, it, vi } from 'vitest';

// The stylesheet only reads these from the UI package; the real one pulls in react-native.
vi.mock('@gymos/ui', () => ({
  GD_SKY_CLASS: 'gd-sky',
  GD_BEZIER: new Proxy({}, { get: () => [0, 0, 1, 1] }),
  GD_MS: new Proxy({}, { get: () => 100 }),
  cssBezier: () => 'linear',
  gdFontFace: () => ({ fontFamily: 'f' }),
  gdSpringCurve: () => ({ points: [0, 1] }),
}));

const { clientPageWebCss } = await import('./client-page-web-css');

describe('the client page web CSS', () => {
  it('gives the note box its height before the editor loads, so the sheet does not jump', () => {
    expect(clientPageWebCss()).toMatch(/\.ta\{[^}]*min-height:112px;/);
  });

  it('leaves 8 under a well heading that has an action (9.27, B17)', () => {
    expect(clientPageWebCss()).toMatch(/\.gd-well \.hrow\{[^}]*margin-bottom:8px;\}/);
  });

  it('hides the page sky only while the roster is mounted beside it, so a first paint keeps it', () => {
    const rule = '.gd-cp>.gd-sky{display:none;}';
    const css = clientPageWebCss();
    expect(css).toContain(`body:has(.gd-cl) ${rule}`);
    expect(css.split(rule)).toHaveLength(2);
  });

  it('hides it at every width, so the list stays under the phone page for the move back to its row', () => {
    const css = clientPageWebCss();
    expect(css.indexOf('body:has(.gd-cl)')).toBeLessThan(css.indexOf('@media (min-width:1024px){'));
  });

  it('the desktop pane fills the stage to its bottom margin whatever its content (owner, 2026-12-11)', () => {
    const css = clientPageWebCss();
    expect(css).not.toContain('.fit');
    expect(css).not.toContain('--ph');
    expect(css).toContain('.gd-cp .card2{inset:100px 24px 24px 576px;}');
  });

  it('desktop: the pane fades in (not on an in-place switch or reduced motion) and fades out while closing', () => {
    const css = clientPageWebCss();
    const desktop = css.slice(css.indexOf('@media (min-width:1024px){'));
    expect(desktop).toContain(
      '.gd-cp:not(.rm):not(.sw) .card2{animation:gdcp-fade 100ms linear both;}',
    );
    expect(desktop).toContain('.gd-cp.gd-cp.cl .card2{animation:gdcp-out 100ms linear both;}');
    expect(css).toContain('@keyframes gdcp-out{to{opacity:0;}}');
  });

  it('from 1024 the text inset is 20 (3.2), over the base rule; the plan action fills its 280 (5.9)', () => {
    const css = clientPageWebCss();
    expect(css).toContain('.gd-cp.gd-cp{--t-move');
    expect(css.slice(css.indexOf('@media (min-width:1024px){'))).toContain(
      '.gd-cp.gd-cp{--in:20px;}',
    );
    expect(css).toContain('.gd-cp .pl-b>*{flex:1 1 auto;}');
  });

  it('layout v3 (O411, O414): one column at every width, no side column and no 1280 grid', () => {
    const css = clientPageWebCss();
    expect(css).not.toContain('r-side');
    expect(css).not.toContain('grid-template-columns:minmax(0,1fr) 336px');
    expect(css).not.toContain('@media (min-width:1280px){.gd-cp .pg');
  });

  it("layout v3, from 1024: the details runs in columns, Plan's wells side by side when two fit, notes 640 wide", () => {
    const css = clientPageWebCss();
    const desktop = css.slice(css.indexOf('@media (min-width:1024px){'));
    expect(desktop).toContain('.gd-cp .kvw{columns:300px;column-gap:32px;}');
    expect(desktop).toContain(
      '.gd-cp .pl2{grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));align-items:start;}',
    );
    expect(desktop).toContain('.gd-cp .tl .nb,.gd-cp .none{max-width:640px;}');
    expect(desktop).toContain('.gd-cp .addn{width:280px;}');
    // Each run keeps its rule, 1 px up; the wrapper clips the one at the top of a column (5.6).
    expect(css).toContain('.gd-cp .kvw{display:block;overflow:hidden;}');
    expect(css).toContain(
      '.gd-cp .kvw>div{position:relative;top:-1px;break-inside:avoid;border-top:1px solid var(--gd-rule);}',
    );
  });

  it("the row plate fades over 140 ms, 120 under reduced motion, as the chart's mark in hand (7.11)", () => {
    const css = clientPageWebCss();
    expect(css).toContain('.qtl>li::before{');
    expect(css).toContain('transition:opacity 140ms linear;');
    expect(css).toContain('.rm .qtl>li::before{transition-duration:120ms;}');
    expect(css).toContain(
      '@media (prefers-reduced-motion:reduce){.gd-cp .qpb [data-gdq=hand]{transition-duration:120ms;}.gd-cp .qtl>li::before{transition-duration:120ms;}}',
    );
  });

  it("the skeleton blocks are the loaded parts' sizes: the plate 124 (134 from 1024), the plot box 160 (228), the number 48 (56 from 1280)", () => {
    const css = clientPageWebCss();
    expect(css).toContain('.gd-cp .sk .skst{height:124px;');
    expect(css).toContain('.gd-cp .sk .skf{height:160px;');
    expect(css).toContain('.gd-cp .sk .skn{width:97px;height:48px;}');
    const desktop = css.slice(css.indexOf('@media (min-width:1024px){.gd-cp .sk .skst'));
    expect(desktop).toContain('.gd-cp .sk .skst{height:134px;}');
    expect(desktop).toContain('.gd-cp .sk .skf{height:228px;}');
    expect(desktop).toContain('.gd-cp .sk .pl-b>i{height:56px;');
    expect(css).toContain(
      '@media (min-width:1280px){.gd-cp .sk.pg>.in>i:first-child{height:48px!important;}.gd-cp .sk .skn{width:113px;height:56px;}}',
    );
  });
});
