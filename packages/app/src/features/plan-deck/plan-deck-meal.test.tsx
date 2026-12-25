import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { PlanDeckMeal as Meal, PlanDeckOption } from './plan-deck-view';
import type { PlanDeckMealWork } from './use-plan-deck-options';

vi.mock('tamagui', () => ({
  Text: ({
    render: Tag = 'span',
    className,
    children,
  }: {
    render?: 'span' | 'p' | 'dt' | 'dd' | 'h1';
    className?: string;
    children?: ReactNode;
  }) => <Tag className={className}>{children}</Tag>,
  View: ({
    className,
    role,
    children,
  }: {
    className?: string;
    role?: string;
    children?: ReactNode;
  }) => (
    <section className={className} role={role}>
      {children}
    </section>
  ),
}));
vi.mock('@gymos/ui', () => ({
  GdIcon: ({ name }: { name: string }) => <i data-icon={name} />,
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
  aimKcal: '640',
  add: null,
  options: Array.from({ length: n }, (_, i) => option(i + 1, alerts[i] ?? null)),
});
const idle: PlanDeckMealWork = {
  add: null,
  held: false,
  building: null,
  failed: null,
  undo: null,
};
const html = (
  m: Meal,
  chosen = '0.1',
  slide: 'r' | 'l' | null = null,
  work: Partial<PlanDeckMealWork> = {},
  failures: { id: string; line: string; retry: (() => void) | null }[] = [],
) =>
  renderToStaticMarkup(
    <PlanDeckMeal
      m={m}
      chosen={chosen}
      slide={slide}
      work={{ ...idle, ...work }}
      failures={failures}
      onChoose={() => undefined}
      onOpen={() => undefined}
      onAdd={() => undefined}
      onAgain={() => undefined}
      onSelf={() => undefined}
      onUndo={() => undefined}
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
  it('every save that failed is named under the option, as an alert of its own', () => {
    const h = html(meal(2), '0.1', null, {}, [
      { id: 'a', line: 'Option B. Not saved.', retry: () => undefined },
      { id: 'b', line: 'Option A. Rice. Not saved.', retry: null },
    ]);
    expect(h).toMatch(/role="alert"><span>Option B\. Not saved\.<\/span><button[^>]*>Try again/);
    expect(h).toMatch(/role="alert"><span>Option A\. Rice\. Not saved\.<\/span><\/span>/);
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

describe('adding an option to a draft (17.7)', () => {
  it('one option: the row holds only the add button, named for the meal', () => {
    const h = html(meal(1), '0.1', null, { add: 'B' });
    expect(h).not.toContain('data-props');
    expect(h).toContain('aria-label="Add option B to Breakfast"');
  });
  it('building: the new segment is pressed and waits, and the stage line stands in for the option', () => {
    const h = html(meal(2), '0.1', null, {
      held: true,
      building: { planId: 'p1', mealKey: '0', letter: 'C', key: null },
    });
    const p = props(h);
    expect(p.value).toBe('building');
    expect(h).toContain('<aside data-chosen="building">');
    expect(p.items.at(-1)).toMatchObject({ label: 'C', name: 'Option C, being built' });
    expect(h).toContain('Building option C: allowed foods, fitted to about 640 kcal');
    expect(h).not.toContain('data-option');
  });
  it('a failed build is an alert with both ways on, over the option that was there', () => {
    const h = html(meal(1), '0.1', null, {
      failed: {
        planId: 'p1',
        lost: false,
        isAway: false,
        mealKey: '0',
        letter: 'B',
        line: 'Why. Nothing was added.',
      },
    });
    expect(h).toContain('role="alert"');
    expect(h).toContain('Couldn&#x27;t build option B');
    expect(h).toContain('Try again');
    expect(h).toContain('Build it yourself');
    expect(h).toContain('data-option="0.1"');
  });
  it('an added option offers Undo', () => {
    const undo = {
      planId: 'p1',
      lost: false,
      isAway: false,
      mealKey: '0',
      key: '0.2',
      letter: 'B',
      before: '0.1',
      foods: 'i2',
      busy: false,
      error: '',
    };
    const h = html(meal(2), '0.2', null, { undo });
    expect(h).toContain('Option B added by the planner.');
    expect(h).toContain('>Undo<');
    expect(h).not.toContain('<p class="undo5"');
  });
  it('no clear answer: "Check again" in place of "Try again", and no Undo that could take the next option', () => {
    const failed = {
      planId: 'p1',
      mealKey: '0',
      letter: 'B',
      line: 'Why.',
      lost: true,
      isAway: false,
    };
    const h = html(meal(1), '0.1', null, { failed });
    expect(h).toContain('Option B may not be added');
    expect(h).toContain('Check again');
    expect(h).not.toContain('Try again');
    expect(h).not.toContain('Build it yourself');
    const undo = {
      planId: 'p1',
      mealKey: '0',
      key: '0.2',
      letter: 'B',
      before: '0.1',
      foods: 'i2',
      busy: false,
      error: 'Why.',
      lost: true,
      isAway: false,
    };
    expect(html(meal(2), '0.2', null, { undo })).not.toContain('>Undo<');
  });
});
