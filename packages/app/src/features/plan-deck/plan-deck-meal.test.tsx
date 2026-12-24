import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { PlanDeckMeal as Meal, PlanDeckOption } from './plan-deck-view';

vi.mock('tamagui', () => ({
  View: ({ className, children }: { className?: string; children?: ReactNode }) => (
    <section className={className}>{children}</section>
  ),
}));
vi.mock('../../glass-deck/gd-segmented', () => ({
  GdSegmented: (p: Record<string, unknown>) => (
    <nav
      data-props={JSON.stringify({
        variant: p.variant,
        label: p.label,
        value: p.value,
        buttonPadX: p.buttonPadX,
        gap: p.gap,
        buttonMinWidth: p.buttonMinWidth,
        items: p.items,
      })}
    />
  ),
}));
vi.mock('@gymos/ui', () => ({ GdIcon: () => null }));
vi.mock('./plan-deck-option-tabs', () => ({
  PlanDeckOptionTabs: ({ chosen, children }: { chosen: string; children: ReactNode }) => (
    <aside data-chosen={chosen}>{children}</aside>
  ),
}));
vi.mock('./plan-deck-option-row', () => ({
  PlanDeckOptionRow: ({ o, slide }: { o: PlanDeckOption; slide: string | null }) => (
    <button data-option={o.key} data-slide={slide ?? ''} />
  ),
}));

const { PlanDeckMeal } = await import('./plan-deck-meal');

const option = (n: number, alert: 'over' | 'flag' | null = null) =>
  ({
    key: `0.${n}`,
    letter: 'ABC'[n - 1],
    seg: { name: `Option ${'ABC'[n - 1]}, in range`, alert },
  }) as unknown as PlanDeckOption;
const meal = (n: number, alerts: ('over' | 'flag' | null)[] = []): Meal => ({
  key: '0',
  name: 'Breakfast',
  options: Array.from({ length: n }, (_, i) => option(i + 1, alerts[i] ?? null)),
});
const html = (
  m: Meal,
  chosen = '0.1',
  slide: 'r' | 'l' | null = null,
  failed: string | null = null,
) =>
  renderToStaticMarkup(
    <PlanDeckMeal
      m={m}
      chosen={chosen}
      slide={slide}
      failed={failed}
      onChoose={() => undefined}
      onOpen={() => undefined}
    />,
  );
const props = (h: string) => {
  const raw = /data-props="([^"]+)"/.exec(h)?.[1];
  if (raw === undefined) throw new Error('no option control drawn');
  return JSON.parse(raw.replace(/&quot;/g, '"')) as {
    variant: string;
    label: string;
    value: string;
    buttonPadX: number;
    gap: number;
    buttonMinWidth: number;
    items: { id: string; label: string; name: string; alert?: string }[];
  };
};

describe('a meal shows one option at a time (v5 17.6, O415 to O417)', () => {
  it('a save that failed is named under the option, as an alert', () => {
    expect(html(meal(2), '0.1', null, 'Option B. Not saved.')).toMatch(
      /role="alert"><span>Option B\. Not saved\.<\/span>/,
    );
  });
  it('one option: no control, its option shown, the title is the name alone', () => {
    const h = html(meal(1));
    expect(h).not.toContain('data-props');
    expect(h).not.toContain('class="sw5"');
    expect(h).toContain('<b>Breakfast</b>');
    expect(h.match(/data-option=/g)).toHaveLength(1);
  });
  it("two options: the compact range control named for the meal, and only the chosen option's body", () => {
    const h = html(meal(2), '0.2', 'r');
    const p = props(h);
    expect(p).toMatchObject({
      variant: 'range',
      label: 'Breakfast options',
      value: '0.2',
      buttonPadX: 18,
      gap: 4,
      buttonMinWidth: 44,
    });
    expect(p.items.map((i) => [i.id, i.label, i.name])).toEqual([
      ['0.1', 'A', 'Option A, in range'],
      ['0.2', 'B', 'Option B, in range'],
    ]);
    expect(h.match(/data-option=/g)).toHaveLength(1);
    expect(h).toContain('data-option="0.2" data-slide="r"');
  });
  it("three options: a hidden option's problem shows on its segment", () => {
    const p = props(html(meal(3, [null, 'over', 'flag'])));
    expect(p.items.map((i) => i.alert ?? null)).toEqual([null, 'over', 'flag']);
  });
  it('the control sits in the scroller, which follows the chosen option (B19)', () => {
    expect(html(meal(2), '0.2')).toMatch(/<aside data-chosen="0.2"><nav [^>]*><\/nav><\/aside>/);
  });
});
