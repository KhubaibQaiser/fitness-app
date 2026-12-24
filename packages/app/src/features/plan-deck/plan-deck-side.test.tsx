import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { PlanDeckVersionRow } from './plan-deck-view';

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
  View: ({ className, children }: { className?: string; children?: ReactNode }) => (
    <section className={className}>{children}</section>
  ),
}));
vi.mock('../../glass-deck/gd-well-section', () => ({
  GdWellSection: ({
    title,
    className,
    action,
    children,
  }: {
    title: string;
    className?: string;
    action?: ReactNode;
    children: ReactNode;
  }) => (
    <article className={className} aria-label={title}>
      {action}
      {children}
    </article>
  ),
}));

const { PlanDeckSide } = await import('./plan-deck-side');

const rows: PlanDeckVersionRow[] = [
  {
    key: 'p4',
    name: 'Version 4',
    chip: { label: 'Draft', tone: 'draft' },
    line: 'Not published yet',
    draft: true,
  },
  {
    key: 'p3',
    name: 'Version 3',
    chip: { label: 'Live', tone: 'live' },
    line: 'Since 6 Aug · 5 weeks',
    draft: false,
  },
  { key: 'p2', name: 'Version 2', chip: null, line: '2 Jul to 6 Aug · 5 weeks', draft: false },
];
const html = (versions: PlanDeckVersionRow[] | null) =>
  renderToStaticMarkup(
    <PlanDeckSide
      rows={[{ label: 'Rules', value: 'Halal' }]}
      versions={versions}
      onEdit={() => undefined}
    />,
  );

describe('the side column (5.6, v5 17.5)', () => {
  it('"Edit" is the well heading\'s small button (B17)', () => {
    expect(html(null)).toContain('class="wact" aria-label="Edit the dietary profile">Edit<');
  });
  it('Kept out, then Versions with each row opening on its dates', () => {
    const h = html(rows);
    expect(h.indexOf('Kept out of this plan')).toBeLessThan(
      h.indexOf('Versions and how they went'),
    );
    expect(h).toContain(
      '<b>Version 3<i class="chip"><i></i>Live</i></b><span>Since 6 Aug · 5 weeks</span>',
    );
    expect(h).toContain('<b>Version 2</b><span>2 Jul to 6 Aug · 5 weeks</span>');
    expect(h).toContain('<li class="vr dis"><b>Version 4<i class="chip off"><i></i>Draft</i></b>');
  });
  it('no published version: Kept out alone', () => {
    expect(html(null)).not.toContain('Versions and how they went');
  });
});
