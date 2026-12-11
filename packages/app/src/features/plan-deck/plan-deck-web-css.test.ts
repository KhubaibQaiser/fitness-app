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
});
