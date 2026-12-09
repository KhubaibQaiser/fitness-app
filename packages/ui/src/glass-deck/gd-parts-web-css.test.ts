import { describe, expect, it } from 'vitest';
import { GD_SKELETON } from './gd-controls-spec';
import { gdPartsWebCss } from './gd-parts-web-css';

describe("the waiting row's breath on the web (9.8, 9.16)", () => {
  const css = gdPartsWebCss();
  it('breathes to .35 and back, 1.3 s ease-in-out, alternating, forever', () => {
    expect(GD_SKELETON).toMatchObject({ breathOpacity: 0.35, breathMs: 1300 });
    expect(css).toContain('@keyframes gd-breathe{to{opacity:0.35}}');
    expect(css).toContain(
      '.gd-breathe{animation:gd-breathe 1300ms ease-in-out infinite alternate}',
    );
  });
  it('does not breathe under reduced motion', () => {
    expect(css).toContain('.gd-rm.gd-breathe{animation:none}');
  });
});
