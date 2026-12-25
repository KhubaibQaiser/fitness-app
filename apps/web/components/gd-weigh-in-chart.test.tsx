// @vitest-environment jsdom
import { act, createElement, useEffect, type ComponentType } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type * as UiKit from '@gymos/ui';
import type * as Chart from '../../../packages/ui/src/glass-deck/gd-weigh-in-chart';

/**
 * The shared weigh-in chart (shared design.md 9.18) rendered on the web: one element named by the trend, on the
 * web and on native, and the draw-in that the Clients card skips when it comes back (Clients 5.6, 7.8).
 */

// Every View's props, so the native accessibility props can be read beside the web DOM they make.
const views = vi.hoisted(() => [] as Record<string, unknown>[]);
// jsdom lays nothing out: with this on, a View that asks for its layout gets a 300 x 100 box, so the layers draw.
const layout = vi.hoisted(() => ({ on: false }));
vi.mock('react-native', async () => {
  const rnw = await vi.importActual<{ View: ComponentType<Record<string, unknown>> }>(
    'react-native-web',
  );
  const { createElement: h, forwardRef } = await import('react');
  const View = forwardRef((props: Record<string, unknown>, ref) => {
    views.push(props);
    const onLayout = props.onLayout as ((e: unknown) => void) | undefined;
    useEffect(() => {
      if (layout.on) onLayout?.({ nativeEvent: { layout: { width: 300, height: 100 } } });
    }, [onLayout]);
    return h(rnw.View, { ...props, ref });
  });
  return { ...rnw, View };
});
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));

let GdWeighInChart: typeof Chart.GdWeighInChart;
let ui: typeof UiKit;
beforeAll(async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  // jsdom has no media queries: answer "no preference", so motion is not reduced.
  window.matchMedia = (media: string) =>
    ({
      media,
      matches: false,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }) as unknown as MediaQueryList;
  // jsdom has no Web Animations: every animation ends at once.
  Element.prototype.animate = function animate() {
    return { finished: Promise.resolve(), cancel: () => undefined } as unknown as Animation;
  };
  ({ GdWeighInChart } = await import('../../../packages/ui/src/glass-deck/gd-weigh-in-chart'));
  ui = await import('@gymos/ui');
});

const host = document.createElement('div');
document.body.append(host);
let root: ReturnType<typeof createRoot> | null = null;
const draw = (props: Partial<Chart.GdWeighInChartProps> = {}) => {
  root = createRoot(host);
  act(() =>
    root?.render(
      createElement(
        ui.TamaguiProvider,
        { config: ui.tamaguiConfig, defaultTheme: 'light' },
        createElement(GdWeighInChart, {
          weighIns: [
            { kg: 82, date: '26 Nov' },
            { kg: 81.4, date: '3 Dec' },
            { kg: 80.9, date: '10 Dec' },
          ],
          kind: 'ink',
          drawn: true,
          ...props,
        }),
      ),
    ),
  );
};
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  views.length = 0;
  vi.restoreAllMocks();
});

describe('GdWeighInChart name (9.18: one element, named by the trend)', () => {
  it('is one img element named by the trend on the web, with no React or DOM warning', () => {
    const errors = vi.spyOn(console, 'error');
    draw();
    expect(errors).not.toHaveBeenCalled();
    const named = host.querySelectorAll('[role="img"][aria-label]');
    expect(named).toHaveLength(1);
    expect(named[0]?.getAttribute('aria-label')).toBe(
      'Weight over the last 3 weigh-ins, 26 Nov to 10 Dec: 82.0 to 80.9 kilograms',
    );
  });
  it("speaks, captions and scales in pounds when the coach's unit is lb (O696)", () => {
    draw({ units: { label: 'lb', spoken: 'pounds', perKg: 1 / 0.45359237 }, plotHeight: 132 });
    expect(host.querySelector('[role="img"]')?.getAttribute('aria-label')).toBe(
      'Weight over the last 3 weigh-ins, 26 Nov to 10 Dec: 180.8 to 178.4 pounds',
    );
    expect(host.textContent).toContain('178.4 lb');
    expect(host.textContent).not.toContain('kg');
  });
  it('carries the native accessibility props, so a screen reader on iOS and Android reads it as one element', () => {
    draw();
    const outer = views.find((p) => p.accessible === true);
    expect(outer).toMatchObject({ accessibilityRole: 'image' });
    expect(outer?.accessibilityLabel).toBe(
      host.querySelector('[role="img"]')?.getAttribute('aria-label'),
    );
  });
  it('has no name and is not one element with fewer than two weigh-ins', () => {
    draw({ weighIns: [{ kg: 80, date: '10 Dec' }] });
    expect(host.querySelector('[role="img"]')).toBeNull();
    expect(views.some((p) => p.accessible === true)).toBe(false);
  });
});

describe('GdWeighInChart instant (Clients 7.8: drawn already when the card comes back)', () => {
  const wipes = () => {
    const spy = vi.fn(() => ({ finished: Promise.resolve(), cancel: vi.fn() }));
    Object.defineProperty(Element.prototype, 'animate', { value: spy, configurable: true });
    return spy;
  };
  it('wipes the plot in when drawn', () => {
    const spy = wipes();
    draw();
    expect(spy).toHaveBeenCalled();
  });
  it('shows the plot at once, without the wipe, when instant', () => {
    const spy = wipes();
    draw({ instant: true });
    expect(spy).not.toHaveBeenCalled();
  });
});

describe("GdWeighInChart's Progress layers (client page 5.8): off by default, drawn when the model gives them", () => {
  const at = (x: number, y: number): [number, number] => [x, y];
  const model = (o: Partial<Chart.GdWeighInChartProps['model'] & object> = {}) => ({
    scale: { lo: 80, span: 4, low: 80, high: 84 },
    line: [at(0, 10), at(100, 90)],
    dot: at(100, 90),
    goalY: 50,
    goalOpacity: 1,
    goalLabel: 'Goal 82.0 kg',
    planned: [at(100, 90), at(100, 90)] as [number[], number[]],
    fromHere: [at(100, 90), at(100, 90)] as [number[], number[]],
    goalDot: at(100, 90),
    journey: 0,
    dates: [
      { x: 0, text: '1 Nov' },
      { x: 50, text: '8 Nov' },
      { x: 100, text: '15 Nov' },
    ],
    name: 'a',
    ...o,
  });
  const drawModel = (m: object) => {
    layout.on = true;
    const spy = vi.fn(() => ({ finished: Promise.resolve(), cancel: vi.fn() }));
    Object.defineProperty(Element.prototype, 'animate', { value: spy, configurable: true });
    draw({ model: m as never });
    return spy;
  };
  const style = (p: Record<string, unknown>): Record<string, unknown> =>
    ([] as Record<string, unknown>[])
      .concat(p.style as Record<string, unknown> | Record<string, unknown>[])
      .reduce((all, one) => ({ ...all, ...one }), {});
  // The weave's box: 14 px tall, under the 100 px plot (client page 5.8).
  const hasWeave = () => views.map(style).some((s) => s.height === 14 && s.top === 106);
  const hairlines = () => views.map(style).filter((s) => s.width === 1 && s.height === 100);
  const datesTop = () =>
    views
      .map(style)
      .filter((s) => s.alignItems === 'center' && s.width !== undefined && 'top' in s);
  const dateTickCount = () =>
    [...host.querySelectorAll('path')].reduce((n, el) => {
      const d = el.getAttribute('d') ?? '';
      return d.includes('M40.5 0') ? d.split('V').length - 1 : n;
    }, 0);
  afterEach(() => {
    layout.on = false;
  });

  it('a default model draws no hairline, marks or weave, and the draw-in clip is the plain one', () => {
    const spy = drawModel(model());
    expect(hairlines()).toHaveLength(0);
    expect(host.querySelector('[aria-hidden="true"] svg[preserveAspectRatio="none"]')).toBeNull();
    expect(hasWeave()).toBe(false);
    const frames = (spy.mock.calls[0] as unknown as [{ clipPath: string }[]])[0];
    expect(frames.map((f) => f.clipPath)).toEqual([
      'inset(-12px 100% -12px -12px)',
      'inset(-12px -12px -12px -12px)',
    ]);
    expect(dateTickCount()).toBe(4);
  });

  it('with a weave the clip reaches 32px under the plot, the dates move down 20px and lose their ticks', () => {
    const plain = (() => {
      drawModel(model());
      return Math.min(...datesTop().map((s) => s.top as number));
    })();
    act(() => root?.unmount());
    root = null;
    views.length = 0;
    const spy = drawModel(model({ weave: { nodes: [10, 50, 90], gaps: [], tail: null } }));
    const frames = (spy.mock.calls[0] as unknown as [{ clipPath: string }[]])[0];
    expect(frames.map((f) => f.clipPath)).toEqual([
      'inset(-12px 100% -32px -12px)',
      'inset(-12px -12px -32px -12px)',
    ]);
    expect(Math.min(...datesTop().map((s) => s.top as number))).toBe(plain + 20);
    expect(dateTickCount()).toBe(1);
    expect(hasWeave()).toBe(true);
  });

  it("draws today's hairline above the goal dot, the visits and plan ticks as one path each, and 27 check-ins no marks", () => {
    drawModel(
      model({
        today: 80,
        visits: [at(10, 20), at(20, 30), at(30, 40)],
        planTicks: [15, 45],
        checkIns: Array.from({ length: 27 }, (_, i) => at(i * 3, 50)),
      }),
    );
    const order = views.map(style);
    const goalDot = order.findIndex((s) => s.borderWidth === 2 && s.borderRadius === 4);
    const hair = order.findIndex((s) => s.width === 1 && s.height === 100);
    expect(goalDot).toBeGreaterThan(-1);
    expect(hair).toBeGreaterThan(goalDot);
    // The mock's rule starts at x: 80% of 300 px, not centred on it.
    expect(order[hair]?.start).toBe(240);
    // Visits and ticks are paths in one svg, not a View each; 27 check-ins draw none of their 9 px marks.
    expect(order.filter((s) => s.width === 5 && s.height === 5)).toHaveLength(0);
    expect(order.filter((s) => s.width === 1.5)).toHaveLength(0);
    expect(order.filter((s) => s.width === 9 && s.height === 9)).toHaveLength(0);
  });

  it('draws a check-in mark for each of 3 check-ins', () => {
    drawModel(model({ checkIns: [at(10, 20), at(20, 30), at(30, 40)] }));
    expect(views.map(style).filter((s) => s.width === 9 && s.height === 9)).toHaveLength(3);
  });

  const paceLines = () =>
    [...host.querySelectorAll('path')].filter(
      (el) => el.getAttribute('stroke-dasharray') === '4 5',
    );
  it('draws the planned pace only when the model gives one', () => {
    drawModel(model());
    expect(paceLines()).toHaveLength(0);
    act(() => root?.unmount());
    drawModel(model({ pace: [at(0, 10), at(100, 50)] }));
    expect(
      paceLines().map((el) => [el.getAttribute('d'), el.getAttribute('stroke-width')]),
    ).toEqual([['M0 10 L300 50', '1.25']]);
  });

  it('leaves the caption out when it is null', () => {
    draw();
    expect(host.textContent).toContain('Last 3 weigh-ins');
    act(() => root?.unmount());
    draw({ caption: null });
    expect(host.textContent).not.toContain('weigh-ins');
  });
});
