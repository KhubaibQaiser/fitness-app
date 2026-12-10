import { describe, expect, it } from 'vitest';
import { skyWebCss } from './sky-web-css';

describe('skyWebCss', () => {
  it('does not move the pools (ruling O237)', () => {
    const css = skyWebCss();
    expect(css).not.toContain('animation');
    expect(css).not.toContain('@keyframes');
    expect(css).toContain('.gd-pool{position:absolute;left:var(--gd-pool-x)');
  });
  it('draws the Clients veil in place of the vignette: whole screen on a phone, fading out beside the roster on desktop (clients design.md 3.6)', () => {
    const css = skyWebCss();
    expect(css).toContain('.gd-veil{position:absolute;inset:0;background:var(--gd-veil);}');
    expect(css).toContain(
      '@media (min-width:1024px){.gd-veil{background:linear-gradient(90deg,var(--gd-veil) 0,var(--gd-veil) 460px,transparent 700px);}}',
    );
    expect(css).toContain(
      '@media (min-width:1280px){.gd-veil{background:linear-gradient(90deg,var(--gd-veil) 0,var(--gd-veil) 540px,transparent 820px);}}',
    );
  });
});
