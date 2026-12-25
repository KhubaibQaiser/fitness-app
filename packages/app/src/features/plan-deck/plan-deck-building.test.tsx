import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';

vi.mock('tamagui', () => ({
  View: (p: { 'aria-busy'?: boolean; children?: ReactNode }) => (
    <section aria-busy={p['aria-busy']}>{p.children}</section>
  ),
}));

const { PlanDeckBuilding } = await import('./plan-deck-building');

it('the building line can take the focus, and is no live region, so it is read once (17.7)', () => {
  const drawn = renderToStaticMarkup(<PlanDeckBuilding letter="C" about="890" />);
  expect(drawn).toMatch(
    /<p class="stage-l" tabindex="-1">.*Building option C: allowed foods, fitted to about 890 kcal/,
  );
  expect(drawn).not.toMatch(/role="status"|aria-live|aria-busy/);
});
