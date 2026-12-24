import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';

vi.mock('tamagui', () => ({
  View: ({ children }: { children?: ReactNode }) => <section>{children}</section>,
}));

const { PlanDeckBuilding } = await import('./plan-deck-building');

it('the building line is a status (17.7)', () => {
  expect(renderToStaticMarkup(<PlanDeckBuilding letter="C" about="890" />)).toMatch(
    /role="status".*Building option C: allowed foods, fitted to about 890 kcal/,
  );
});
