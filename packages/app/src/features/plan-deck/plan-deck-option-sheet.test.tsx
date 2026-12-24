import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import type { PlanDeckEditModel } from './use-plan-deck-edit';

type Box = { className?: string; children?: ReactNode; 'aria-live'?: 'polite' };
vi.mock('tamagui', () => ({
  View: ({ className, children, 'aria-live': live }: Box) => (
    <section className={className} aria-live={live}>
      {children}
    </section>
  ),
  Text: ({ children }: Box) => <span>{children}</span>,
}));
vi.mock('@gymos/ui', () => ({ GdIcon: () => null }));
vi.mock('../../glass-deck/gd-sheet', () => ({
  GdSheet: ({ children }: Box) => <dialog>{children}</dialog>,
}));
vi.mock('./plan-deck-food-row', () => ({ PlanDeckFoodRow: () => null }));
vi.mock('./plan-deck-food-search', () => ({ PlanDeckFoodSearch: () => null }));
vi.mock('./plan-deck-adding-row', () => ({ PlanDeckAddingRow: () => null }));
vi.mock('./plan-deck-count', () => ({ PlanDeckCount: () => null }));
vi.mock('./use-plan-deck-option-sheet', () => ({
  usePlanDeckOptionSheet: () => ({ body: { current: null }, done: { current: null } }),
}));

const { PlanDeckOptionSheet } = await import('./plan-deck-option-sheet');

it('what an edit says is announced inside the sheet: the page behind it is inert and silent', () => {
  const html = renderToStaticMarkup(
    <PlanDeckOptionSheet
      sheet={{
        title: 'Lunch, option B',
        hint: null,
        rows: [],
        total: { tone: 'in', text: 'In range', kcal: 882 },
        edit: null,
      }}
      open
      edit={{ pick: null, adding: null } as unknown as PlanDeckEditModel}
      say={{ text: 'Rice 110 g.', n: 1 }}
      onSay={() => undefined}
      onClose={() => undefined}
    />,
  );
  expect(html).toMatch(/<dialog>.*aria-live="polite".*Rice 110 g\..*<\/dialog>/);
});
