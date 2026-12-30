import type { ComponentProps, ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

type Box = { className?: string; children?: ReactNode };
vi.mock('tamagui', () => ({
  View: ({ className, children }: Box) => <section className={className}>{children}</section>,
}));
vi.mock('@gymos/ui', () => ({ GdIcon: () => null }));
vi.mock('../plan-deck-count', () => ({
  PlanDeckCount: ({ value }: { value: number }) => <>{value}</>,
}));

const { PlanDeckFoodRow } = await import('./plan-deck-food-row');

const unit = { name: 'cup', grams: 158, step: 0.25, max: 2, maxGrams: 316 };
type Over = { max?: null; allergen?: string; refused?: string; live?: true };
type FoodRowEdit = NonNullable<ComponentProps<typeof PlanDeckFoodRow>['edit']>;
const html = (
  amount: number | null,
  over: Over = {},
  edit: Partial<FoodRowEdit> = {},
  kcal: number | null = 205,
) =>
  renderToStaticMarkup(
    <PlanDeckFoodRow
      row={{
        id: 'i1',
        name: 'Basmati rice',
        kcal,
        amount,
        unit: over.max === null ? { ...unit, max: null, maxGrams: null } : unit,
        allergen: over.allergen ?? null,
        ...(over.refused === undefined ? {} : { refused: over.refused }),
      }}
      edit={
        over.live === true
          ? null
          : {
              isFull: false,
              can: () => true,
              isOut: () => false,
              isUnchecked: () => false,
              amountWaits: () => false,
              swapWaits: () => false,
              step: () => undefined,
              startSwap: () => undefined,
              remove: () => undefined,
              checkAgain: () => undefined,
              ...edit,
            }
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

describe('a food row with a waiting change (O783)', () => {
  it('while its check is out the energy is marked as busy', () => {
    expect(html(1, {}, { isOut: () => true })).toContain('<em aria-busy="true">205</em>');
  });
  it('a check with no answer says so, with "Try again" and no energy', () => {
    const row = html(1, {}, { isUnchecked: () => true });
    expect(row).toContain('Not checked: couldn&#x27;t reach the server.');
    expect(row).toContain('Try again');
    expect(row).not.toContain('205');
  });
  it('an amount the server has not said yet is a dash that takes no step', () => {
    const row = html(null, {}, {}, null);
    expect(row).toContain('>–</output>');
    expect(row).toMatch(/aria-label="More Basmati rice" aria-disabled="true"/);
  });
  it('a refused food says why and keeps its "Swap"', () => {
    const row = html(1, { refused: 'Refused: contains milk.' });
    expect(row).toContain('<span class="ref6">Refused: contains milk.</span>');
    expect(row).toContain('aria-label="Swap Basmati rice"');
  });
  it('at 50 changes a swapped food says why its amount waits (O819)', () => {
    const row = html(
      1,
      {},
      {
        isFull: true,
        amountWaits: () => true,
        can: (_row, kind) => kind !== 'step',
      },
    );
    expect(row).toContain('Save first, then change this amount.');
    expect(row).toMatch(/aria-label="Less Basmati rice" aria-disabled="true"/);
    expect(row).not.toMatch(/aria-label="Swap Basmati rice" aria-disabled/);
  });
  it('at 50 changes a food with a new amount says why its Swap waits (O826)', () => {
    const row = html(
      1,
      {},
      { isFull: true, swapWaits: () => true, can: (_row, kind) => kind !== 'swap' },
    );
    expect(row).toContain('<span class="cap">Save first, then swap this food.</span>');
    expect(row).toMatch(/aria-label="Swap Basmati rice"[^>]* aria-disabled="true"/);
    expect(row).not.toContain('then change this amount');
  });
});
