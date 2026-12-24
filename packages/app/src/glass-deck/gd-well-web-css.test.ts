import { describe, expect, it, vi } from 'vitest';

vi.mock('@gymos/ui', () => ({
  GD_MS: new Proxy({}, { get: () => 100 }),
  gdFontFace: () => ({ fontFamily: 'f' }),
}));

const { gdWellWebCss } = await import('./gd-well-web-css');

describe('the well web CSS', () => {
  it('draws a heading action as a small button that is still 44 to touch (9.27, B17)', () => {
    const css = gdWellWebCss();
    const rule = /\.gd-well \.wact\{([^}]*)\}/.exec(css)?.[1];
    expect(rule).toContain('min-height:28px;');
    expect(rule).toContain('padding:0 12px;');
    expect(rule).toContain('border-radius:10px;');
    expect(rule).toContain('background:var(--gd-field);');
    expect(rule).toContain('box-shadow:inset 0 0 0 1px var(--gd-rule);');
    expect(css).toContain('.gd-well .wact::after{content:"";position:absolute;inset:-8px;}');
  });
});
