import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { planMenuRows } from '../../plan-deck-draft';

type Box = { className?: string; children?: ReactNode; style?: object } & Record<string, unknown>;
vi.mock('tamagui', () => ({
  Text: ({
    render: Tag = 'span',
    className,
    children,
  }: {
    render?: 'span' | 'p' | 'dt' | 'dd' | 'h1';
    className?: string;
    children?: ReactNode;
  }) => <Tag className={className}>{children}</Tag>,
  View: ({ className, children, style, onPress: _p, ref: _r, ...rest }: Box) => (
    <section className={className} style={style} {...rest}>
      {children}
    </section>
  ),
}));
vi.mock('@gymos/platform', () => ({
  GlassDeckSurface: ({ className, radius, children }: Box) => (
    <aside className={className} data-radius={String(radius)}>
      {children}
    </aside>
  ),
}));
vi.mock('@gymos/ui', () => ({ GdIcon: ({ name }: { name: string }) => <i data-icon={name} /> }));
vi.mock('../../use-plan-deck-menu', () => ({
  usePlanDeckMenu: (open: boolean) => ({
    mounted: open,
    shown: open,
    desktop: true,
    hostRef: () => undefined,
    ref: { current: null },
    first: { current: null },
  }),
}));

const { PlanDeckMenu } = await import('./plan-deck-menu');
const { PlanDeckStrip } = await import('../plan-deck-strip');

const menu = (
  status: Parameters<typeof planMenuRows>[0],
  pdf: { busy: boolean; error: string | null } = { busy: false, error: null },
  open = true,
) =>
  renderToStaticMarkup(
    <PlanDeckMenu
      open={open}
      at={{ top: 70, end: 32 }}
      rows={planMenuRows(status, status === 'PUBLISHED')}
      pdf={pdf}
      onRow={() => undefined}
      onClose={() => undefined}
    />,
  );

describe('the More menu (design 5.7, 17.4, shared 9.25)', () => {
  it('is a named menu of menuitems, placed under its button on desktop', () => {
    const h = menu('DRAFT');
    expect(h).toContain('role="menu" aria-label="More actions"');
    expect(h.match(/role="menuitem"/g)).toHaveLength(3);
    expect(h).toContain('--top:70px;--end:32px');
    expect(h).toContain('data-radius="24"');
    expect(h).toContain('class="mi dng"');
  });
  it('needs review: the discard row is disabled and says why', () => {
    expect(menu('NEEDS_REVIEW')).toMatch(
      /class="mi" aria-disabled="true"[^>]*><i data-icon="x"><\/i><span>Discard this draft<small>Only a draft can be discarded<\/small>/,
    );
  });
  it('the PDF row shows the busy state; a failure is said under the rows, outside the menu role', () => {
    expect(menu('PUBLISHED', { busy: true, error: null })).toContain('aria-busy="true"');
    const h = menu('PUBLISHED', { busy: false, error: "Couldn't prepare the PDF. Try again." });
    expect(h).toContain(
      `</button></section><p class="pl-e" role="alert">Couldn&#x27;t prepare the PDF. Try again.</p>`,
    );
  });
  it('draws nothing while closed', () => {
    expect(menu('DRAFT', undefined, false)).toBe('');
  });
});

describe('the strip More button', () => {
  const strip = (name: string | null, open = false) =>
    renderToStaticMarkup(
      <PlanDeckStrip
        name={name}
        onBack={() => undefined}
        onMore={() => undefined}
        moreOpen={open}
      />,
    );
  it('is a named menu opener once the client has loaded, and absent before', () => {
    const h = strip('Demo client');
    expect(h).toContain('aria-label="More actions"');
    expect(h).toContain('aria-haspopup="menu"');
    expect(h).toContain('aria-expanded="false"');
    expect(strip('Demo client', true)).toContain('aria-expanded="true"');
    expect(strip(null)).not.toContain('More actions');
  });
  it('is absent when the menu has no row (O811)', () => {
    const h = renderToStaticMarkup(
      <PlanDeckStrip name="Demo client" onBack={() => undefined} onMore={null} moreOpen={false} />,
    );
    expect(h).toContain('Demo client');
    expect(h).not.toContain('More actions');
  });
});
