import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { PlanDeckMoreSheet } from './plan-deck-more-sheet';
import { PlanDeckStrip } from './plan-deck-strip';

vi.mock('tamagui', () => ({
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

describe('the More sheet (O404: the classic editor stays reachable until part 5)', () => {
  it('holds one row, "Edit in the classic editor"', () => {
    const h = renderToStaticMarkup(
      <PlanDeckMoreSheet open onClose={() => undefined} onClassic={() => undefined} />,
    );
    expect(h).toContain('aria-label="More actions"');
    expect(h).toContain('Edit in the classic editor');
    expect(h.match(/<button/g)).toHaveLength(1);
  });
  it('draws nothing while closed', () => {
    expect(
      renderToStaticMarkup(
        <PlanDeckMoreSheet open={false} onClose={() => undefined} onClassic={() => undefined} />,
      ),
    ).toBe('');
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
