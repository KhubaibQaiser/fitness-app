// @vitest-environment jsdom
import { act, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { View } from 'react-native';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useGdChartDraw } from '../../../packages/ui/src/glass-deck/use-gd-chart-draw';
import { useReducedMotion } from '../../../packages/ui/src/motion/use-reduced-motion';

vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('../../../packages/ui/src/motion/use-reduced-motion', () => ({
  useReducedMotion: vi.fn(),
}));

type PlotProps = { drawn: boolean; delayMs?: number; below?: number; instant?: boolean };

const Plot = ({ drawn, delayMs, below, instant }: PlotProps) => {
  const { plotRef, plotStyle } = useGdChartDraw([], drawn, instant, delayMs, below);
  return <View ref={plotRef} style={plotStyle} />;
};

const animate = vi.fn();
const originalAnimate = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'animate');
let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;

const renderPlot = (props: PlotProps) => {
  act(() =>
    root.render(
      <StrictMode>
        <Plot {...props} />
      </StrictMode>,
    ),
  );
  const plot = host.firstElementChild;
  if (!(plot instanceof HTMLElement)) throw new Error('Missing chart plot');
  return plot;
};

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.mocked(useReducedMotion).mockReturnValue(false);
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
  vi.unstubAllGlobals();
});

it('uses the current delay and clip on each rising edge and keeps the current animation through updates', () => {
  const cancel = vi.fn();
  animate.mockReturnValueOnce({ cancel, finished: Promise.resolve() });

  expect(renderPlot({ drawn: false }).style.opacity).toBe('0');
  expect(animate).not.toHaveBeenCalled();

  expect(renderPlot({ drawn: true, delayMs: 240, below: 20 }).style.opacity).toBe('1');
  expect(animate).toHaveBeenCalledExactlyOnceWith(
    [{ clipPath: 'inset(-12px 100% -32px -12px)' }, { clipPath: 'inset(-12px -12px -32px -12px)' }],
    { duration: 520, delay: 240, easing: 'cubic-bezier(0.16,1,0.3,1)', fill: 'backwards' },
  );

  renderPlot({ drawn: true, delayMs: 80, below: 20 });
  expect(animate).toHaveBeenCalledTimes(1);
  expect(cancel).not.toHaveBeenCalled();

  expect(renderPlot({ drawn: false, delayMs: 80, below: 4 }).style.opacity).toBe('0');
  renderPlot({ drawn: true, delayMs: 80, below: 4 });
  expect(animate).toHaveBeenCalledTimes(2);
  expect(animate).toHaveBeenLastCalledWith(
    [{ clipPath: 'inset(-12px 100% -16px -12px)' }, { clipPath: 'inset(-12px -12px -16px -12px)' }],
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
  vi.mocked(useReducedMotion).mockReturnValue(true);
  expect(renderPlot({ drawn: false }).style.opacity).toBe('1');
  expect(renderPlot({ drawn: true }).style.opacity).toBe('1');
  vi.mocked(useReducedMotion).mockReturnValue(false);
  renderPlot({ drawn: true });

  renderPlot({ drawn: false, instant: true });
  expect(renderPlot({ drawn: true, instant: true }).style.opacity).toBe('1');
  renderPlot({ drawn: true });
  expect(animate).not.toHaveBeenCalled();
});
