import { describe, expect, it, vi } from 'vitest';

vi.mock('@gymos/ui', () => ({
  GD_SKY_CLASS: 'gd-sky',
  GD_BEZIER: new Proxy({}, { get: () => [0, 0, 1, 1] }),
  GD_MS: new Proxy({}, { get: () => 100 }),
  cssBezier: () => 'linear',
  GD_SIDE_CLEAR: '0px',
  GD_SIDE_START: '0px',
  gdFontFace: () => ({ fontFamily: 'f' }),
  gdSideMoveCss: () => '',
  gdSpringCurve: () => ({ points: [0, 1] }),
}));

const { accountWebCss } = await import('./account-web-css');

describe('the Account web CSS', () => {
  it('draws the About sentences as separate blocks, so the rule sits above the first one only', () => {
    expect(accountWebCss()).toMatch(/\.about p\{[^}]*display:block;/);
  });
});
