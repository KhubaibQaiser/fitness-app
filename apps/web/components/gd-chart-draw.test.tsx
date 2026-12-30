// @vitest-environment jsdom
import { act, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import type * as ReactNative from 'react-native';
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import type * as UiKit from '@gymos/ui';
import type { GdChartModel, GdWeighInChartProps } from '@gymos/ui';

const motion = vi.hoisted((): { update?: (reduced: boolean) => void } => ({}));
vi.mock('react-native', async () => {
  const web = await vi.importActual<typeof ReactNative>('react-native-web');
  return {
    ...web,
    AccessibilityInfo: {
      ...web.AccessibilityInfo,
      addEventListener: (event: string, update: (reduced: boolean) => void) => {
        if (event === 'reduceMotionChanged') motion.update = update;
        return {
          remove: () => {
            delete motion.update;
          },
        };
      },
      isReduceMotionEnabled: () => Promise.resolve(false),
    },
  };
});
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));

type PlotProps = Pick<GdWeighInChartProps, 'drawn' | 'drawDelayMs' | 'model' | 'instant'>;

const withWeave: GdChartModel = {
  name: 'Weight trend',
  scale: { lo: 80, span: 4, low: 80, high: 84 },
  line: [
    [0, 50],
    [100, 50],
  ],
  dot: [100, 50],
  goalY: 50,
  goalOpacity: 0,
  goalLabel: '',
  planned: [
    [0, 50],
    [100, 50],
  ],
  fromHere: [
    [0, 50],
    [100, 50],
  ],
  goalDot: [100, 50],
  journey: 0,
  dates: [],
  weave: { nodes: [10, 90], gaps: [], tail: null },
};

const animate = vi.fn();
const originalAnimate = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'animate');
let ui: typeof UiKit;
let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;

const setReducedMotion = (reduced: boolean) => {
  const update = motion.update;
  if (update === undefined) throw new Error('Missing reduced-motion subscriber');
  act(() => update(reduced));
};

const renderPlot = (props: PlotProps) => {
  act(() =>
    root.render(
      <StrictMode>
        <ui.TamaguiProvider config={ui.tamaguiConfig} defaultTheme="light">
          <ui.GdWeighInChart
            weighIns={[
              { kg: 82, date: '26 Nov' },
              { kg: 81, date: '3 Dec' },
            ]}
            kind="ink"
            {...props}
          />
        </ui.TamaguiProvider>
      </StrictMode>,
    ),
  );
  const plot = host.querySelector('[role="img"] [style*="opacity:"]');
  if (!(plot instanceof HTMLElement)) throw new Error('Missing chart plot');
  return plot;
};

beforeAll(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('matchMedia', (media: string) => ({
    media,
    matches: false,
    addListener: () => undefined,
    removeListener: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
  ui = await import('@gymos/ui');
});

afterAll(() => vi.unstubAllGlobals());

beforeEach(() => {
  setReducedMotion(false);
  animate.mockReset().mockImplementation(() => ({ finished: Promise.resolve() }));
  Object.defineProperty(HTMLElement.prototype, 'animate', { configurable: true, value: animate });
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  if (originalAnimate === undefined) {
    Reflect.deleteProperty(HTMLElement.prototype, 'animate');
  } else {
    Object.defineProperty(HTMLElement.prototype, 'animate', originalAnimate);
  }
});

it('uses the current delay and clip on each rising edge and keeps the current animation through updates', () => {
  const cancel = vi.fn();
  animate.mockReturnValueOnce({ cancel, finished: Promise.resolve() });

  expect(renderPlot({ drawn: false }).style.opacity).toBe('0');
  expect(animate).not.toHaveBeenCalled();

  expect(renderPlot({ drawn: true, drawDelayMs: 240, model: withWeave }).style.opacity).toBe('1');
  expect(animate).toHaveBeenCalledExactlyOnceWith(
    [{ clipPath: 'inset(-12px 100% -32px -12px)' }, { clipPath: 'inset(-12px -12px -32px -12px)' }],
    { duration: 520, delay: 240, easing: 'cubic-bezier(0.16,1,0.3,1)', fill: 'backwards' },
  );

  renderPlot({ drawn: true, drawDelayMs: 80, model: withWeave });
  expect(animate).toHaveBeenCalledTimes(1);
  expect(cancel).not.toHaveBeenCalled();

  expect(renderPlot({ drawn: false, drawDelayMs: 80 }).style.opacity).toBe('0');
  renderPlot({ drawn: true, drawDelayMs: 80 });
  expect(animate).toHaveBeenCalledTimes(2);
  expect(animate).toHaveBeenLastCalledWith(
    [{ clipPath: 'inset(-12px 100% -12px -12px)' }, { clipPath: 'inset(-12px -12px -12px -12px)' }],
    { duration: 520, delay: 80, easing: 'cubic-bezier(0.16,1,0.3,1)', fill: 'backwards' },
  );
  expect(cancel).not.toHaveBeenCalled();
});

it('draws once on an initially drawn mount, with the default timing, and handles cancellation', async () => {
  animate.mockImplementationOnce(() => ({
    finished: Promise.reject(new DOMException('Animation cancelled', 'AbortError')),
  }));

  expect(renderPlot({ drawn: true }).style.opacity).toBe('1');
  await act(() => Promise.resolve());

  expect(animate).toHaveBeenCalledExactlyOnceWith(
    [{ clipPath: 'inset(-12px 100% -12px -12px)' }, { clipPath: 'inset(-12px -12px -12px -12px)' }],
    { duration: 520, delay: 120, easing: 'cubic-bezier(0.16,1,0.3,1)', fill: 'backwards' },
  );
});

it('shows reduced-motion and instant plots without a wipe or a delayed replay', () => {
  setReducedMotion(true);
  expect(renderPlot({ drawn: false }).style.opacity).toBe('1');
  expect(renderPlot({ drawn: true }).style.opacity).toBe('1');
  setReducedMotion(false);
  renderPlot({ drawn: true });

  renderPlot({ drawn: false, instant: true });
  expect(renderPlot({ drawn: true, instant: true }).style.opacity).toBe('1');
  renderPlot({ drawn: true });
  expect(animate).not.toHaveBeenCalled();
});
