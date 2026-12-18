import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { PlanDeckOptionRow } from './plan-deck-option-row';
import type { PlanDeckOption } from './plan-deck-view';

vi.mock('@gymos/ui', () => ({
  GdIcon: ({ name }: { name: string }) => <i data-icon={name} />,
}));

const option = (over: Partial<PlanDeckOption> = {}): PlanDeckOption => ({
  key: '0.1',
  letter: 'A',
  foods: [{ key: 'i1', amount: '100 g', name: 'Eggs', change: null }],
  removed: [],
  sub: null,
  kcal: '1,404',
  mark: { tone: 'in', text: 'in range' },
  label: 'Breakfast, option A: 100 g eggs. 1,404 kilocalories, in range',
  changes: null,
  sheet: {
    title: 'Breakfast, option A',
    hint: null,
    rows: [],
    total: { tone: 'in', text: 'In range', kcal: '1,404' },
  },
  ...over,
});
const html = (o: PlanDeckOption) =>
  renderToStaticMarkup(<PlanDeckOptionRow o={o} onOpen={() => undefined} />);

describe('PlanDeckOptionRow (design 5.5, direction A)', () => {
  it('draws the letter disc, the energy with its unit, the amount and name, and the label', () => {
    const h = html(option());
    expect(h).toContain('class="op"');
    expect(h).toContain(
      'aria-label="Breakfast, option A: 100 g eggs. 1,404 kilocalories, in range"',
    );
    expect(h).toContain('1,404 <span>kcal</span>');
    expect(h).toContain('<span class="fa">100 g</span><span class="fn">Eggs</span>');
    expect(h).toContain('data-icon="check"');
    expect(h).not.toContain('aria-describedby');
  });
  it('an out-of-range mark takes the over tone and the alert icon', () => {
    const h = html(option({ mark: { tone: 'off', text: '+7%' } }));
    expect(h).toContain('class="op ov"');
    expect(h).toContain('data-icon="alert"');
    expect(h).toContain('+7%');
  });
  it('an allergy takes the bad tone and shows its line', () => {
    const h = html(
      option({
        mark: { tone: 'allergy', text: 'allergy' },
        sub: 'Contains peanut. Replace it before you publish.',
      }),
    );
    expect(h).toContain('class="op bad"');
    expect(h).toContain(
      '<small class="al">Contains peanut. Replace it before you publish.</small>',
    );
  });
  it('no mark: the plain tone and no mark element', () => {
    const h = html(option({ mark: null }));
    expect(h).toContain('class="op"');
    expect(h).not.toContain('class="mk"');
  });
  it('a draft shows "was", "new" and the struck removed food, and points the button at the spoken changes', () => {
    const h = html(
      option({
        foods: [
          { key: 'i1', amount: '100 g', name: 'Eggs', change: { kind: 'was', was: '120 g' } },
          { key: 'i2', amount: '80 g', name: 'Paratha', change: { kind: 'new' } },
        ],
        removed: [{ key: 'f-toast', amount: '40 g', name: 'Toast' }],
        changes: 'Eggs, was 120 g. Paratha, new. Toast, removed.',
      }),
    );
    expect(h).toContain('<span class="fa ch">100 g</span>');
    expect(h).toContain('<small>was 120 g</small>');
    expect(h).toContain('<small class="dl">new</small>');
    expect(h).toContain('<s class="fa">40 g</s><s class="fn">Toast</s>');
    const id = /aria-describedby="([^"]+)"/.exec(h)?.[1];
    expect(id).toBeDefined();
    expect(h).toContain(
      `<span id="${id}" class="sr">Eggs, was 120 g. Paratha, new. Toast, removed.</span>`,
    );
  });
});
