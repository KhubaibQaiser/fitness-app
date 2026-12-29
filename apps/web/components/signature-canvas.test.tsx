// @vitest-environment jsdom
import { act, createElement, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import * as drawing from '../../../packages/ui/src/components/signature-pad/signature-controller';
import type { Stroke } from '../../../packages/ui/src/components/signature-pad/signature-strokes';
import { useSignatureCanvas } from '../../../packages/ui/src/components/signature-pad/use-signature-canvas';

type PadProps = {
  onChange: (png: string | null) => void;
  strokes: Stroke[];
};

const Pad = ({ onChange, strokes }: PadProps) => {
  const { canvasProps, clear, signed } = useSignatureCanvas(onChange, { strokes });
  return (
    <>
      {createElement('canvas', canvasProps)}
      <button type="button" onClick={clear}>
        {signed ? 'Clear signature' : 'Unsigned'}
      </button>
    </>
  );
};

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('keeps one drawing controller across rerenders, repaints on resize and theme changes, and disconnects', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  let reportResize: () => void = () => undefined;
  const observe = vi.fn();
  const disconnect = vi.fn();
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        reportResize = callback;
      }
      observe = observe;
      disconnect = disconnect;
    },
  );

  // jsdom has a canvas element but no 2D implementation.
  const clearRect = vi.fn();
  const stroke = vi.fn();
  const canvasContext = {
    setTransform: vi.fn(),
    clearRect,
    fillRect: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke,
  };
  const contextDescriptor = Object.getOwnPropertyDescriptor(
    HTMLCanvasElement.prototype,
    'getContext',
  );
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
    configurable: true,
    value: () => canvasContext,
  });
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/png;base64,UE5H');
  const disconnectTheme = vi.spyOn(MutationObserver.prototype, 'disconnect');
  const createController = vi.spyOn(drawing, 'createSignatureController');
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const first = vi.fn();
  const latest = vi.fn();
  const strokes: Stroke[] = [];
  const render = (onChange: PadProps['onChange']) =>
    act(() =>
      root.render(
        <StrictMode>
          <Pad strokes={strokes} onChange={onChange} />
        </StrictMode>,
      ),
    );
  const initialClass = document.documentElement.className;

  try {
    render(first);
    const canvas = host.querySelector('canvas');
    if (!canvas) throw new Error('Missing signature canvas');
    expect(observe).toHaveBeenLastCalledWith(canvas);
    expect(clearRect).toHaveBeenCalled();

    const initialAllocations = createController.mock.calls.length;
    const initialObservations = observe.mock.calls.length;
    const sendPointer = (type: string) =>
      act(() => {
        canvas.dispatchEvent(new MouseEvent(type, { bubbles: true, clientX: 5, clientY: 8 }));
      });

    sendPointer('pointerdown');
    expect(stroke).toHaveBeenCalledTimes(1);
    expect(first).not.toHaveBeenCalled();
    render(latest);
    sendPointer('pointerup');
    expect(host.textContent).toBe('Clear signature');
    expect(latest).toHaveBeenCalledExactlyOnceWith('UE5H');
    expect(first).not.toHaveBeenCalled();
    expect(createController).toHaveBeenCalledTimes(initialAllocations);
    expect(observe).toHaveBeenCalledTimes(initialObservations);

    stroke.mockClear();
    reportResize();
    expect(stroke).toHaveBeenCalledTimes(1);
    await act(async () => {
      document.documentElement.classList.toggle('signature-test-theme');
      await Promise.resolve();
    });
    expect(stroke).toHaveBeenCalledTimes(2);
    expect(latest).toHaveBeenCalledTimes(1);

    act(() => host.querySelector('button')?.click());
    expect(host.textContent).toBe('Unsigned');
    expect(strokes).toEqual([]);
    expect(latest.mock.calls).toEqual([['UE5H'], [null]]);
  } finally {
    act(() => root.unmount());
    document.documentElement.className = initialClass;
    host.remove();
    if (contextDescriptor)
      Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', contextDescriptor);
  }
  expect(disconnect).toHaveBeenCalledTimes(observe.mock.calls.length);
  expect(disconnectTheme).toHaveBeenCalledTimes(observe.mock.calls.length);
});
