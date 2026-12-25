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

const { accountWebCss } = await import('./account-web-css');

describe("the Account pane's shadow (account design 4)", () => {
  const css = accountWebCss();
  const [phone, desktop] = css.split('@media (min-width:1024px){');

  it('scrolls to the screen edges, the top included, and pads its content back by the same amount', () => {
    expect(css).toContain(
      '.gd-account .col [data-gd-scroll][data-gd-scroll]{margin-left:calc(-1*var(--edge-l));margin-right:calc(-1*var(--edge-r));}',
    );
    expect(css).toContain(
      '.gd-account .col [data-gd-scroll][data-gd-scroll]>*{padding-top:var(--edge-t);padding-left:var(--edge-l);padding-right:var(--edge-r);}',
    );
  });
  it("takes the column's own distance from each edge, phone and desktop", () => {
    expect(phone).toContain(
      '.col{position:absolute;inset:0 16px;--edge-t:calc(env(safe-area-inset-top,0px) + 12px);--edge-l:max(16px,calc((100vw - 488px)/2));--edge-r:var(--edge-l);',
    );
    expect(desktop).toContain(
      `.col{inset:0 auto 0 ${GD_SIDE_START};width:min(680px,calc(100% - ${GD_SIDE_CLEAR}));--edge-t:24px;--edge-l:${GD_SIDE_START};--edge-r:calc(100vw - ${GD_SIDE_START} - min(680px,100vw - ${GD_SIDE_CLEAR}));`,
    );
  });
});
