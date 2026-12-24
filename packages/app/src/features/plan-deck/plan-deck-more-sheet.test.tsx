import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { PlanDeckMoreSheet } from './plan-deck-more-sheet';
import { PlanDeckStrip } from './plan-deck-strip';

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
vi.mock('@gymos/ui', () => ({ GdIcon: ({ name }: { name: string }) => <i data-icon={name} /> }));
vi.mock('../../glass-deck/gd-sheet', () => ({
  GdSheet: ({ open, title, children }: { open: boolean; title: string; children: ReactNode }) =>
    open ? (
      <section role="dialog" aria-label={title}>
        {children}
      </section>
    ) : null,
}));

const sheet = (open: boolean, pdf: { busy: boolean; error: string | null } | null = null) =>
  renderToStaticMarkup(
    <PlanDeckMoreSheet
      open={open}
      onClose={() => undefined}
      onClassic={() => undefined}
      pdf={pdf === null ? null : { ...pdf, onPress: () => undefined }}
    />,
  );

describe('the More sheet (O404: the classic editor stays reachable until part 5; v5 17.4)', () => {
  it('a draft: one row, "Edit in the classic editor", and no PDF (O416, open point 37)', () => {
    const h = sheet(true);
    expect(h).toContain('aria-label="More actions"');
    expect(h).toContain('Edit in the classic editor');
    expect(h).not.toContain('Download as PDF');
    expect(h.match(/<button/g)).toHaveLength(1);
  });
  it('a live plan adds "Download as PDF" with its small line', () => {
    const h = sheet(true, { busy: false, error: null });
    expect(h.match(/<button/g)).toHaveLength(2);
    expect(h).toContain('data-icon="dl"');
    expect(h).toContain('Download as PDF<small>The version the client follows</small>');
    expect(h).toContain('aria-busy="false"');
    expect(h).not.toContain('role="alert"');
  });
  it('the PDF row shows the busy state, and a failed download says so under it (moved from the head)', () => {
    expect(sheet(true, { busy: true, error: null })).toContain('aria-busy="true"');
    expect(sheet(true, { busy: false, error: "Couldn't prepare the PDF. Try again." })).toContain(
      `<p class="pl-e" role="alert">Couldn&#x27;t prepare the PDF. Try again.</p>`,
    );
  });
  it('draws nothing while closed', () => {
    expect(sheet(false)).toBe('');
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
  it('is a named dialog opener once the client has loaded, and absent before', () => {
    const h = strip('Demo client');
    expect(h).toContain('aria-label="More actions"');
    expect(h).toContain('aria-haspopup="dialog"');
    expect(h).toContain('aria-expanded="false"');
    expect(strip('Demo client', true)).toContain('aria-expanded="true"');
    expect(strip(null)).not.toContain('More actions');
  });
});
