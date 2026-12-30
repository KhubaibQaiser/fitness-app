import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import type { PlanDeckVersionModel } from '../../use-plan-deck-version';

type Box = { children?: ReactNode } & Record<string, unknown>;
vi.mock('tamagui', () => ({
  Text: (p: Box) => <span {...p} />,
  View: (p: Box) => <section {...p} />,
}));
vi.mock('@gymos/ui', () => ({
  GdIcon: ({ name }: { name: string }) => <i data-icon={name} />,
  GdWeighInChart: ({ plotHeight }: { plotHeight: number }) => <figure data-plot={plotHeight} />,
}));
vi.mock('../../../../glass-deck/gd-sheet/gd-sheet', () => ({
  GdSheet: ({ title, titleMark, hint, children }: Record<string, ReactNode>) => (
    <dialog>
      <h2>
        {title}
        {titleMark}
      </h2>
      <p>{hint}</p>
      {children}
    </dialog>
  ),
}));

const { PlanDeckVersionSheet } = await import('./plan-deck-version-sheet');

type Shown = NonNullable<PlanDeckVersionModel['shown']>;
const draw = (shown: Partial<Shown> = {}, over: Partial<PlanDeckVersionModel> = {}) =>
  renderToStaticMarkup(
    <PlanDeckVersionSheet
      v={{
        open: true,
        mealsError: null,
        say: { text: 'Loading foods.', n: 1 },
        onRetry: () => undefined,
        show: () => undefined,
        close: () => undefined,
        shown: {
          name: 'Version 3',
          chip: { label: 'Live', tone: 'live' },
          hint: '6 Aug to today, 5 weeks at 2,010 kcal a day.',
          unit: 'kg',
          chart: { model: null, legend: '84.9 to 83.4 kg', weighIns: [] },
          planned: true,
          facts: [{ label: 'Warning', value: 'Rapid weight loss', flag: true }],
          adherence: { heading: 'Adherence at each check-in, out of 5', bars: [3, 2] },
          meals: [{ key: '0', label: 'Lunch', lines: ['A: 100 g rice', 'B: 2 roti'] }],
          ...shown,
        },
        ...over,
      }}
    />,
  );

it('shows the title, the plot, the legend, the rows, the bars and the foods', () => {
  const h = draw();
  expect(h).toContain('<h2>Version 3<i class="chip"><i></i>Live</i></h2>');
  expect(h).toContain(
    'Weight, kg</p><section class="plot"><figure data-plot="140"></figure></section>',
  );
  expect(h).toContain('84.9 to 83.4 kg</span><span><i class="l2"></i>the goal&#x27;s pace</span>');
  expect(h).toContain('<li><span>Warning</span><b class="flg">Rapid weight loss</b></li>');
  expect(h).toContain('<p class="sh-h">Adherence at each check-in, out of 5</p>');
  expect(h).toContain('role="img" aria-label="Adherence by check-in: 3, 2 out of 5"');
  expect(h).toContain('<i style="height:18px"></i>3</span>');
  expect(h).toContain('<span>Lunch</span><b><span>A: 100 g rice</span><span>B: 2 roti</span></b>');
});
it('has one button, Close: there is no route yet to use a plan again', () => {
  expect(draw().match(/<button/g)).toHaveLength(1);
  expect(draw()).toContain('>Close</button>');
});
it('leaves out the legend, the planned pace and the bars when there is nothing to show', () => {
  const h = draw({
    planned: false,
    adherence: { heading: 'Adherence at each check-in, out of 5', bars: [] },
    chart: { model: null, legend: null, weighIns: [] },
  });
  expect(h).not.toContain('class="lg"');
  expect(h).not.toContain('Adherence');
  expect(draw({ planned: false })).not.toContain('the goal&#x27;s pace');
  expect(draw({ chart: null })).not.toContain('Weight, kg');
  expect(draw({ chart: null })).not.toContain('class="plot"');
});
it('the foods wait as blocks, and a failed read says so with "Try again"', () => {
  expect(draw({ meals: null })).toContain('<section class="skel" aria-hidden="true">');
  const failed = draw({ meals: null }, { mealsError: 'The connection dropped.' });
  expect(failed).toMatch(/role="alert".*The connection dropped\..*Try again/);
  expect(failed).not.toContain('class="skel"');
  expect(draw()).toContain('aria-live="polite" class="sr"');
  expect(draw()).toContain('Loading foods.');
});
