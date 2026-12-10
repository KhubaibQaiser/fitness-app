// @vitest-environment jsdom
import { act, createElement, type ComponentType } from 'react';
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
vi.mock('react-native', async () => {
  const rnw = await vi.importActual<{ View: ComponentType<Record<string, unknown>> }>(
    'react-native-web',
  );
  const { createElement: h, forwardRef } = await import('react');
  const View = forwardRef((props: Record<string, unknown>, ref) => {
    views.push(props);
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
