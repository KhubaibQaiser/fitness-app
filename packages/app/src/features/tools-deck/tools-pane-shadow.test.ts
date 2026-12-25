import { describe, expect, it, vi } from 'vitest';
import { GD_SIDE_CLEAR, GD_SIDE_START } from '../../../../ui/src/glass-deck/gd-side-css';

vi.mock('@gymos/ui', () => ({
  GD_BEZIER: new Proxy({}, { get: () => [0, 0, 1, 1] }),
  GD_MS: new Proxy({}, { get: () => 100 }),
  GD_SIDE_CLEAR,
  GD_SIDE_START,
  cssBezier: () => 'linear',
  gdFontFace: () => ({ fontFamily: 'f' }),
  gdSideMoveCss: () => '',
  gdSpringCurve: () => ({ points: [0, 1] }),
}));

const { toolsWebCss } = await import('./tools-web-css');

describe("the Tools panes' shadows (tools design 4)", () => {
  const css = toolsWebCss();
  const [phone, desktop] = css.split('@media (min-width:1024px){.gd-tools .app{');

  it('scrolls to the screen edges and pads its content back by the same amount', () => {
    expect(css).toContain(
      '.gd-tools .col [data-gd-scroll][data-gd-scroll]{margin-left:calc(-1*var(--edge-l));margin-right:calc(-1*var(--edge-r));}',
    );
    expect(css).toContain(
      '.gd-tools .col [data-gd-scroll][data-gd-scroll]>*{padding-top:var(--edge-t);padding-left:var(--edge-l);padding-right:var(--edge-r);}',
    );
  });
  it('keeps its top on the phone, so nothing shows above the pinned results', () => {
    expect(phone).toContain(
      '.col{position:absolute;inset:calc(env(safe-area-inset-top,0px) + 12px) 16px 0;--edge-t:0px;--edge-l:max(16px,calc((100vw - 488px)/2));--edge-r:var(--edge-l);}',
    );
  });
  it('reaches the top of the screen on desktop', () => {
    expect(desktop).toContain(
      `.col{inset:0 16px 0 ${GD_SIDE_START};--edge-t:24px;--edge-l:${GD_SIDE_START};--edge-r:16px;}`,
    );
  });
  it('pins the results where the content starts', () => {
    expect(css).toContain('.gd-tools .res{position:sticky;top:var(--edge-t);z-index:6;}');
  });
});
