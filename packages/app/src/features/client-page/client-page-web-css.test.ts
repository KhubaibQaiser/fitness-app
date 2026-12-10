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
  it('hides the page sky only while the roster is mounted beside it, so a first paint keeps it', () => {
    const rule = '.gd-cp>.gd-sky{display:none;}';
    const css = clientPageWebCss();
    expect(css).toContain(`body:has(.gd-cl) ${rule}`);
    expect(css.split(rule)).toHaveLength(2);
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
});
