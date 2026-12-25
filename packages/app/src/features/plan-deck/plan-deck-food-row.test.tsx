import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { PlanDeckEditModel } from './use-plan-deck-edit';

type Box = { className?: string; children?: ReactNode };
vi.mock('tamagui', () => ({
  View: ({ className, children }: Box) => <section className={className}>{children}</section>,
}));
vi.mock('@gymos/ui', () => ({ GdIcon: () => null }));
vi.mock('./plan-deck-count', () => ({
  PlanDeckCount: ({ value }: { value: number }) => <>{value}</>,
}));

const { PlanDeckFoodRow } = await import('./plan-deck-food-row');

const unit = { name: 'cup', grams: 158, step: 0.25, max: 2, maxGrams: 316 };
const html = (amount: number, over: { max?: null; allergen?: string; live?: true } = {}) =>
  renderToStaticMarkup(
    <PlanDeckFoodRow
      row={{
        id: 'i1',
        name: 'Basmati rice',
        kcal: 205,
        amount: 1,
        unit: over.max === null ? { ...unit, max: null, maxGrams: null } : unit,
        allergen: over.allergen ?? null,
      }}
      edit={
        over.live === true
          ? null
          : ({ amountOf: () => amount, saveOf: () => null } as unknown as PlanDeckEditModel)
      }
      only={false}
    />,
  );

describe('a food row in its household unit (5.8)', () => {
  it('shows the amount, and the most for one meal only when one more press would pass it', () => {
    expect(html(1.75)).toContain('>1¾\u00a0cups</output>');
    expect(html(1.75)).not.toContain('Most for one meal');
    expect(html(2)).toContain('Most for one meal: 2\u00a0cups.');
    expect(html(2)).toMatch(/aria-label="More Basmati rice" aria-disabled="true"/);
  });
  it('never claims a most the catalog doesn’t hold, and an allergen takes the line’s place', () => {
    expect(html(2, { max: null })).not.toContain('Most for one meal');
    expect(html(2, { allergen: 'Contains milk.' })).not.toContain('Most for one meal');
  });
  it('a live plan shows the amount as text', () => {
    expect(html(1, { live: true })).toContain('<span class="am">1\u00a0cup</span>');
  });
});
