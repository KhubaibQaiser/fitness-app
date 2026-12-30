import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('tamagui', () => ({
  Text: ({ children }: { children?: ReactNode }) => <span>{children}</span>,
  View: ({ children }: { children?: ReactNode }) => <section>{children}</section>,
}));
vi.mock('@gymos/ui', () => ({ GdIcon: () => null }));
vi.mock('../../../../glass-deck/gd-well-section/gd-well-section', () => ({
  GdWellSection: ({ action, children }: { action: ReactNode; children: ReactNode }) => (
    <section>
      {action}
      {children}
    </section>
  ),
}));

const { ClientPagePlanSide } = await import('./client-page-plan-side');

describe("Plan's side wells", () => {
  it('draw "Edit" and "Add" as the well heading\'s small button (B17)', () => {
    const html = renderToStaticMarkup(
      <ClientPagePlanSide
        goal={[{ label: 'Objective', value: 'Lose weight' }]}
        diet={[]}
        goalHref="/goal"
        dietHref="/diet"
        onGo={() => undefined}
      />,
    );
    expect(html).toContain('class="wact" aria-label="Edit goal">Edit<');
    expect(html).toContain('class="wact" aria-label="Add dietary profile">Add<');
  });
});
