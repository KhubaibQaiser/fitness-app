// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import type { GdChartModel } from '@gymos/ui';
import { useClientPageTween } from './use-client-page-tween';

vi.mock('@gymos/ui', () => ({
  gdSpringCurve: () => ({ points: [0, 1], durationMs: 492 }),
}));

const chart = (name: string): GdChartModel => ({
  name,
  scale: { lo: 60, span: 20, low: 60, high: 80 },
  line: [[0, 50]],
  dot: [0, 50],
  goalY: 50,
  goalOpacity: 0,
  goalLabel: '',
  planned: [
    [0, 50],
    [0, 50],
  ],
  fromHere: [
    [0, 50],
    [0, 50],
  ],
  goalDot: [0, 50],
  journey: 0,
  dates: [],
});

it('takes width-only changes at once and uses the current drawn range on a chart update', () => {
  const schedule = vi.fn(() => 1);
  const cancel = vi.fn();
  vi.stubGlobal('requestAnimationFrame', schedule);
  vi.stubGlobal('cancelAnimationFrame', cancel);
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const root = createRoot(document.createElement('section'));
  const initial = chart('Initial width');
  const resized = chart('New width');
  const ranged = chart('New range');
  let shown: GdChartModel | null = null;

  const Harness = ({ target, range }: { target: GdChartModel; range: string }) => {
    shown = useClientPageTween(target, false, [range]);
    return null;
  };
  const draw = (target: GdChartModel, range: string) => {
    act(() => root.render(createElement(Harness, { target, range })));
  };

  try {
    draw(initial, 'goal');
    draw(resized, 'goal');
    expect(shown).toBe(resized);
    expect(schedule).not.toHaveBeenCalled();

    draw(resized, 'month');
    expect(schedule).not.toHaveBeenCalled();
    draw(ranged, 'month');
    expect(schedule).toHaveBeenCalledOnce();
    expect(shown).toBe(resized);
  } finally {
    act(() => root.unmount());
    vi.unstubAllGlobals();
  }
  expect(cancel).toHaveBeenCalledWith(1);
});
