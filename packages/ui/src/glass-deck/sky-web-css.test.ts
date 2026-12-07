import { describe, expect, it } from 'vitest';
import { skyWebCss } from './sky-web-css';

describe('skyWebCss', () => {
  it('does not move the pools (ruling O237)', () => {
    const css = skyWebCss();
    expect(css).not.toContain('animation');
    expect(css).not.toContain('@keyframes');
    expect(css).toContain('.gd-pool{position:absolute;left:var(--gd-pool-x)');
  });
});
