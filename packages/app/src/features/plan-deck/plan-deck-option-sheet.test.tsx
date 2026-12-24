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
vi.mock('../../glass-deck/gd-sheet', () => ({
  GdSheet: ({ children }: Box) => <dialog>{children}</dialog>,
}));
vi.mock('./plan-deck-option-foods', () => ({ PlanDeckOptionFoods: () => null }));
vi.mock('./plan-deck-option-links', () => ({ PlanDeckOptionLinks: () => null }));
vi.mock('./plan-deck-food-search', () => ({ PlanDeckFoodSearch: () => null }));
vi.mock('./use-plan-deck-option-sheet', () => ({
  usePlanDeckOptionSheet: () => ({
    body: { current: null },
    done: { current: null },
    field: { current: null },
  }),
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
      fresh={false}
      open
      edit={{ pick: null, adding: null } as unknown as PlanDeckEditModel}
      say={{ text: 'Rice 110 g.', n: 1 }}
      onSay={() => undefined}
      onRemove={() => undefined}
      onClose={() => undefined}
    />,
  );
  expect(html).toMatch(/<dialog>.*aria-live="polite".*Rice 110 g\..*<\/dialog>/);
});

it.each([
  [true, 'aria-disabled="true">Remove option</button>'],
  [false, '"act danger">Remove option</button>'],
])('while another food change is being saved (%s), Remove option waits', (reshaping, button) => {
  const row = { id: 'i1', name: 'Rice', kcal: 130, amount: 100, allergen: null };
  const unit = { name: 'g', grams: 1, step: 10, max: null, maxGrams: null };
  const html = renderToStaticMarkup(
    <PlanDeckOptionSheet
      sheet={{
        title: 'Lunch, option B',
        hint: null,
        rows: [{ ...row, unit }],
        total: { tone: 'in', text: 'In range', kcal: 882 },
        edit: { mealIndex: 1, mealSlot: 'lunch', option: 2, letter: 'B', only: false, blocked: {} },
      }}
      fresh={false}
      open
      edit={{ pick: null, adding: null, reshaping } as unknown as PlanDeckEditModel}
      say={{ text: '', n: 0 }}
      onSay={() => undefined}
      onRemove={() => undefined}
      onClose={() => undefined}
    />,
  );
  expect(html).toContain(button);
});
