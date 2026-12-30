import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import type { PlanDeckEditModel } from '../../use-plan-deck-edit';

type Box = { className?: string; children?: ReactNode; 'aria-live'?: 'polite' };
vi.mock('tamagui', () => ({
  View: ({ className, children, 'aria-live': live }: Box) => (
    <section className={className} aria-live={live}>
      {children}
    </section>
  ),
  Text: ({ children }: Box) => <span>{children}</span>,
}));
vi.mock('../../../../glass-deck/gd-sheet/gd-sheet', () => ({
  GdSheet: ({ children }: Box) => <dialog>{children}</dialog>,
}));
vi.mock('./components/plan-deck-option-foods', () => ({ PlanDeckOptionFoods: () => null }));
vi.mock('./components/plan-deck-option-links', () => ({ PlanDeckOptionLinks: () => null }));
vi.mock('../plan-deck-food-search', () => ({
  PlanDeckFoodSearch: ({ children }: Box) => <search>{children}</search>,
}));
vi.mock('../plan-deck-fit/plan-deck-fit', () => ({
  PlanDeckFit: ({ kcal }: { kcal: string }) => <b>{`fit ${kcal}`}</b>,
}));
vi.mock('../../use-plan-deck-option-sheet', () => ({
  usePlanDeckOptionSheet: () => ({
    body: { current: null },
    done: { current: null },
    field: { current: null },
    swap: { current: null },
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
      food={null}
      edit={{ pick: null } as unknown as PlanDeckEditModel}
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
])('while the option can not be changed (%s), Remove option waits', (waits, button) => {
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
      food={null}
      edit={{ pick: null, waits, canRemoveOption: true } as unknown as PlanDeckEditModel}
      say={{ text: '', n: 0 }}
      onSay={() => undefined}
      onRemove={() => undefined}
      onClose={() => undefined}
    />,
  );
  expect(html).toContain(button);
});

it.each([
  ['an option built by hand, out of its calories', true, '890', true],
  ['one in range', true, undefined, false],
  ['one that was there before', false, '890', false],
])('%s offers to fit the amounts: %s', (_, fresh, fitTo, offered) => {
  const unit = { name: 'g', grams: 1, step: 10, max: null, maxGrams: null };
  const html = renderToStaticMarkup(
    <PlanDeckOptionSheet
      sheet={{
        title: 'Lunch, option C',
        hint: null,
        rows: [{ id: 'i1', name: 'Rice', kcal: 130, amount: 100, allergen: null, unit }],
        total: {
          tone: 'off',
          text: 'Under by 57%',
          kcal: 380,
          ...(fitTo === undefined ? {} : { fitTo }),
        },
        edit: { mealIndex: 1, mealSlot: 'lunch', option: 3, letter: 'C', only: false, blocked: {} },
      }}
      fresh={fresh}
      open
      food={null}
      edit={{ pick: null } as unknown as PlanDeckEditModel}
      say={{ text: '', n: 0 }}
      onSay={() => undefined}
      onRemove={() => undefined}
      onClose={() => undefined}
    />,
  );
  expect(html.includes('fit 890')).toBe(offered);
});

it('an option built by hand says that it waits for Save', () => {
  const html = renderToStaticMarkup(
    <PlanDeckOptionSheet
      sheet={{
        title: 'Lunch, option C',
        hint: null,
        rows: [],
        total: { tone: 'none', text: '', kcal: null },
        edit: { mealIndex: 1, mealSlot: 'lunch', option: 3, letter: 'C', only: false, blocked: {} },
      }}
      fresh
      open
      food={null}
      edit={{ pick: null } as unknown as PlanDeckEditModel}
      say={{ text: '', n: 0 }}
      onSay={() => undefined}
      onRemove={() => undefined}
      onClose={() => undefined}
    />,
  );
  expect(html).toContain(
    'No foods yet. Option C is added when you press Save; the client sees nothing until you publish.',
  );
});
