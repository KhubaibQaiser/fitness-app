import { describe, expect, it } from 'vitest';
import { gdSideAt } from '../gd-side-css';
import { skyWebCss } from './sky-web-css';

describe('skyWebCss', () => {
  it('leaves the Glass Deck variables to their one gd-vars sheet (ADR-0028 W4-shell fix)', () => {
    expect(skyWebCss()).not.toContain('--gd-base:');
    expect(skyWebCss()).not.toContain(':root{');
    expect(skyWebCss()).not.toContain('html.t_dark{');
  });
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
      `@media (min-width:1024px){.gd-veil{background:linear-gradient(90deg,var(--gd-veil) 0,var(--gd-veil) ${gdSideAt(212)},transparent ${gdSideAt(452)});}}`,
    );
    expect(css).toContain(
      `@media (min-width:1280px){.gd-veil{background:linear-gradient(90deg,var(--gd-veil) 0,var(--gd-veil) ${gdSideAt(292)},transparent ${gdSideAt(572)});}}`,
    );
  });
  it("carries the veil to the Inbox's 680 px column at the shell's content edge (inbox design.md 3.6)", () => {
    const css = skyWebCss();
    expect(css).toContain(
      `@media (min-width:1024px){.gd-veil-inbox{background:linear-gradient(90deg,var(--gd-veil) 0,var(--gd-veil) ${gdSideAt(720)},transparent ${gdSideAt(900)});}}`,
    );
    expect(css).toContain(
      `@media (min-width:1280px){.gd-veil-inbox{background:linear-gradient(90deg,var(--gd-veil) 0,var(--gd-veil) ${gdSideAt(720)},transparent ${gdSideAt(1000)});}}`,
    );
  });
});
