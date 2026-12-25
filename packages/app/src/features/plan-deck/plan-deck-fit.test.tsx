import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import type { PlanDeckEditModel } from './use-plan-deck-edit';

vi.mock('tamagui', () => ({
  View: ({ className, children }: { className?: string; children?: ReactNode }) => (
    <section className={className}>{children}</section>
  ),
}));
vi.mock('@gymos/ui', () => ({ GdIcon: ({ name }: { name: string }) => <i data-icon={name} /> }));

const { PlanDeckFit } = await import('./plan-deck-fit');

const draw = (edit: Partial<PlanDeckEditModel>) =>
  renderToStaticMarkup(
    <PlanDeckFit
      kcal="890"
      edit={{ fitting: null, fitWaits: false, ...edit } as unknown as PlanDeckEditModel}
    />,
  );
const fitting = {
  planId: 'p1',
  optionKey: '1.2',
  error: null,
  lost: false,
  retry: null,
  isAway: false,
};

it('names the calories it aims for', () => {
  expect(draw({})).toContain(
    '<i data-icon="swap"></i>Fit the amounts to about 890 kcal</button></section>',
  );
});
it('is busy and off while it runs, with the same words', () => {
  const html = draw({ fitting, fitWaits: true });
  expect(html).toContain('aria-busy="true" aria-disabled="true"');
  expect(html).toContain('Fit the amounts to about 890 kcal');
});
it('a failure is an alert with "Try again"', () => {
  const html = draw({ fitting: { ...fitting, error: 'Something went wrong.' } });
  expect(html).toMatch(/aria-busy="false".*role="alert".*Something went wrong\..*Try again/);
});
