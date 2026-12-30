import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';

type Box = {
  render?: 'span' | 'p' | 'b';
  className?: string;
  role?: string;
  children?: ReactNode;
};
vi.mock('tamagui', () => ({
  Text: ({ render: Tag = 'span', className, children }: Box) => (
    <Tag className={className}>{children}</Tag>
  ),
  View: ({ className, role, children }: Box) => (
    <article className={className} role={role}>
      {children}
    </article>
  ),
}));
vi.mock('@gymos/ui', () => ({ GdIcon: ({ name }: { name: string }) => <i data-icon={name} /> }));

const { PlanDeckAddSnack } =
  await import('./components/plan-deck-add-sheet/components/plan-deck-add-snack');
const { PlanDeckMealHead } = await import('./components/plan-deck-meal-head');
const { PlanDeckSnackCard } = await import('./components/plan-deck-snack-card');
const { PlanDeckSnackEmpty } = await import('./components/plan-deck-snack-empty');
const press = () => undefined;

it.each([
  ['Snack', 'Remove this snack'],
  ['Morning snack', 'Remove the morning snack'],
  ['Afternoon snack', 'Remove the afternoon snack'],
])('"Remove" on %s is named for the reader (sheet 1)', (name, label) => {
  const h = renderToStaticMarkup(
    <PlanDeckMealHead name={name} isWaiting={false} onRemove={press} />,
  );
  expect(h).toContain(`<b>${name}</b>`);
  expect(h).toContain(`aria-label="${label}"`);
  expect(h).toContain('</i>Remove</button>');
});
it('a meal that stays has its name alone', () => {
  expect(
    renderToStaticMarkup(<PlanDeckMealHead name="Lunch" isWaiting={false} onRemove={null} />),
  ).not.toContain('<button');
});
it('the card waits where the snack will stand, and its line can take the focus (sheet 2)', () => {
  const h = renderToStaticMarkup(
    <PlanDeckSnackCard card={{ kind: 'making', about: '204' }} onAgain={press} />,
  );
  expect(h).toContain('aria-label="New snack"');
  expect(h).toMatch(
    /<p class="stage-l" tabindex="-1">.*Building a snack: allowed foods, fitted to about 204 kcal/,
  );
  expect(h).not.toContain('<button');
});
it('the same card says what went wrong, as an alert, with "Try again" (sheet 5)', () => {
  const h = renderToStaticMarkup(
    <PlanDeckSnackCard card={{ kind: 'failed', title: 'No.', line: 'Why.' }} onAgain={press} />,
  );
  expect(h).toMatch(/role="alert".*<b>No\.<\/b><p>Why\.<\/p>.*Try again<\/button>/);
});
it('an empty snack says why and offers "Add a food"; a live plan only says that it is empty (sheet 3)', () => {
  const draft = renderToStaticMarkup(<PlanDeckSnackEmpty about="204" onAdd={press} />);
  expect(draft).toContain(
    '<b>This snack is empty</b><p>The planner found no foods that fit about 204 kcal. Add them yourself.</p>',
  );
  expect(draft).toContain('Add a food</button>');
  expect(renderToStaticMarkup(<PlanDeckSnackEmpty about="204" onAdd={null} />)).not.toMatch(
    /<p>|<button/,
  );
});
it('"Add a snack" is dimmed while the plan is being changed, like "Add option"', () => {
  const add = (isWaiting: boolean) =>
    renderToStaticMarkup(<PlanDeckAddSnack isWaiting={isWaiting} onAdd={press} />);
  expect(add(false)).toContain('Add a snack</button>');
  expect(add(false)).not.toContain('aria-disabled');
  expect(add(true)).toContain('aria-disabled="true"');
});
it('"Remove" is dimmed while the plan is being changed', () => {
  const head = (isWaiting: boolean) =>
    renderToStaticMarkup(<PlanDeckMealHead name="Snack" isWaiting={isWaiting} onRemove={press} />);
  expect(head(false)).not.toContain('aria-disabled');
  expect(head(true)).toContain('aria-disabled="true"');
});
