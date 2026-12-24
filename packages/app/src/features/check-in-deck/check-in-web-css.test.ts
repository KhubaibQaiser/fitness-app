import { describe, expect, it, vi } from 'vitest';

vi.mock('@gymos/ui', () => ({
  GD_BEZIER: new Proxy({}, { get: () => [0, 0, 1, 1] }),
  GD_MS: new Proxy({}, { get: () => 100 }),
  cssBezier: () => 'linear',
  GD_SIDE_CLEAR: '0px',
  GD_SIDE_START: '0px',
  gdFontFace: () => ({ fontFamily: 'f' }),
  gdSideMoveCss: () => '',
  gdSpringCurve: () => ({ points: [0, 1] }),
}));

const { checkInWebCss } = await import('./check-in-web-css');

describe('the check-in head on the phone (5.1, 5.2)', () => {
  const css = checkInWebCss();

  it('puts the who line under the title, beside the back button', () => {
    expect(css).toContain('.hdr{display:grid;grid-template-columns:44px minmax(0,1fr);');
    expect(css).toMatch(/\.who\{grid-column:2;grid-row:2;/);
  });

  it('keeps the earlier and later buttons in a column of their own', () => {
    expect(css).toMatch(/\.pn\{grid-column:3;grid-row:1 \/ span 2;/);
  });
});
