import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { PlanDeckOption } from '../../../plan-deck-view';
import { PlanDeckOptionRow } from './plan-deck-option-row';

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
  target: '473',
  seg: { name: 'Option A, in range', alert: null },
  mark: { tone: 'in', text: 'in range' },
  rangeWords: 'in range',
  label: 'Breakfast, option A: 100 g eggs. 1,404 of about 473 kilocalories, in range',
  changes: null,
  sheet: {
    title: 'Breakfast, option A',
    hint: null,
    rows: [],
    total: { tone: 'in', text: 'In range', kcal: 1404 },
    edit: null,
  },
  ...over,
});
const html = (o: PlanDeckOption, slide: 'r' | 'l' | null = null) =>
  renderToStaticMarkup(<PlanDeckOptionRow o={o} slide={slide} onOpen={() => undefined} />);

describe('PlanDeckOptionRow (design 5.5, v5 17.6: the chosen option)', () => {
  it('draws the figure against its target, the amount and name, and the label; no letter disc', () => {
    const h = html(option());
    expect(h).toContain('class="op"');
    expect(h).toContain(
      'aria-label="Breakfast, option A: 100 g eggs. 1,404 of about 473 kilocalories, in range"',
    );
    expect(h).toContain('1,404 <small>of about 473 kcal</small>');
    expect(h).not.toContain('class="l"');
    expect(h).not.toContain('<li');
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
  it('without a target the figure reads "1,404 kcal"', () => {
    expect(html(option({ target: null }))).toContain('1,404 <small>kcal</small>');
  });
  it('slides in from the side its letter lies on (17.11)', () => {
    expect(html(option(), 'r')).toContain('class="op in-r"');
    expect(html(option({ mark: { tone: 'off', text: '+7%' } }), 'l')).toContain(
      'class="op ov in-l"',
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
