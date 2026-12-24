import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

type Box = { className?: string; children?: ReactNode; style?: object };
vi.mock('tamagui', () => ({
  View: ({ className, children, style }: Box) => (
    <section className={className} style={style}>
      {children}
    </section>
  ),
}));
vi.mock('@gymos/ui', () => ({
  GD_GLASS_STYLE_HREF: 'g',
  GlassDeckSky: () => null,
  glassDeckWebCss: () => '',
}));
vi.mock('./plan-deck-web-css', () => ({ PLAN_DECK_STYLE_HREF: 'p', planDeckWebCss: () => '' }));
const start = vi.hoisted(() => ({ px: 248 }));
vi.mock('../../glass-deck/use-gd-sidebar-compact', () => ({ useGdContentStart: () => start.px }));

const { PlanDeckGround } = await import('./plan-deck-ground');

describe("the pane starts where the shell's content starts (v4 finding, v5 17.14)", () => {
  it('says when a sheet covers the page', () => {
    const html = (covered: boolean) =>
      renderToStaticMarkup(
        <PlanDeckGround light="clear" covered={covered}>
          x
        </PlanDeckGround>,
      );
    expect(html(true)).toContain('class="gd-pl cov"');
    expect(html(false)).toContain('class="gd-pl"');
  });
  it('248 beside the full sidebar, 96 beside the compact one', () => {
    const html = () => renderToStaticMarkup(<PlanDeckGround light="clear">x</PlanDeckGround>);
    expect(html()).toContain('--pl-start:248px');
    start.px = 96;
    expect(html()).toContain('--pl-start:96px');
  });
});
