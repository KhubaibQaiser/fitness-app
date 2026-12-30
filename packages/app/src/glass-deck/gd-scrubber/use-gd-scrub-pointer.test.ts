// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useGdScrubPointer } from './use-gd-scrub-pointer';

const handlers = { begin: vi.fn(), move: vi.fn(), end: vi.fn() };
const capture = vi.fn();

const Probe = ({ visible, active }: { visible: boolean; active: boolean }) => {
  const ref = useGdScrubPointer(handlers, active);
  return visible ? createElement('div', { ref }) : null;
};

let host: HTMLDivElement;
let root: Root;
const render = (visible: boolean, active = true) =>
  act(() => root.render(createElement(Probe, { visible, active })));

const strip = () => {
  const el = host.querySelector('div');
  if (el === null) throw new Error('Expected the scrub strip');
  return el;
};

const attach = (active = true) => {
  render(true, active);
  return Object.assign(strip(), {
    setPointerCapture: capture,
    getBoundingClientRect: () => new DOMRect(0, 100, 20, 300),
  });
};

const pointer = (target: Element, type: string, pointerId: number, init?: MouseEventInit) => {
  const event = new MouseEvent(type, init);
  Object.defineProperty(event, 'pointerId', { value: pointerId });
  act(() => {
    target.dispatchEvent(event);
  });
};

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.clearAllMocks();
  host = document.createElement('div');
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

describe('the web scrubber pointer (9.19)', () => {
  it('attaches when the strip appears after a long list loads', () => {
    render(false);
    const el = attach();
    pointer(el, 'pointerdown', 7, { clientY: 250 });
    expect(handlers.begin).toHaveBeenCalledWith(150);
  });

  it('re-attaches when the strip goes and comes back, and lets go of the old one', () => {
    const first = attach();
    render(false);
    pointer(first, 'pointerdown', 1, { clientY: 300 });
    expect(handlers.begin).not.toHaveBeenCalled();
    const second = attach();
    pointer(second, 'pointerdown', 1, { clientY: 150 });
    expect(handlers.begin).toHaveBeenCalledExactlyOnceWith(50);
  });

  it('captures the pointer, measures the press from the strip and moves from the press', () => {
    const el = attach();
    pointer(el, 'pointerdown', 7, { clientY: 250 });
    expect(capture).toHaveBeenCalledWith(7);
    expect(handlers.begin).toHaveBeenCalledWith(150);
    pointer(el, 'pointermove', 7, { clientY: 290 });
    expect(handlers.move).toHaveBeenCalledWith(40);
    pointer(el, 'pointerup', 7);
    expect(handlers.end).toHaveBeenCalledTimes(1);
  });

  it('ignores a move without a press, a secondary button and a cancel without a press', () => {
    const el = attach();
    pointer(el, 'pointermove', 1, { clientY: 290 });
    pointer(el, 'pointerdown', 1, { clientY: 250, button: 2 });
    pointer(el, 'pointercancel', 1);
    expect(handlers.move).not.toHaveBeenCalled();
    expect(handlers.begin).not.toHaveBeenCalled();
    expect(handlers.end).not.toHaveBeenCalled();
  });

  it('ends only once if the pointer is cancelled and capture is lost', () => {
    const el = attach();
    pointer(el, 'pointerdown', 1, { clientY: 250 });
    pointer(el, 'pointercancel', 1);
    pointer(el, 'lostpointercapture', 1);
    expect(handlers.end).toHaveBeenCalledTimes(1);
  });

  it('a second pointer neither starts a press nor moves or ends the first', () => {
    const el = attach();
    pointer(el, 'pointerdown', 1, { clientY: 250 });
    pointer(el, 'pointerdown', 2, { clientY: 400 });
    pointer(el, 'pointermove', 2, { clientY: 500 });
    pointer(el, 'pointerup', 2);
    expect(handlers.begin).toHaveBeenCalledTimes(1);
    expect(handlers.move).not.toHaveBeenCalled();
    expect(handlers.end).not.toHaveBeenCalled();
  });

  it.each(['pointerup', 'pointercancel', 'lostpointercapture'])(
    'ends the drag when the strip goes away and ignores a late %s',
    (release) => {
      const el = attach();
      pointer(el, 'pointerdown', 1, { clientY: 250 });
      render(false);
      expect(handlers.end).toHaveBeenCalledTimes(1);

      pointer(el, 'pointermove', 1, { clientY: 290 });
      pointer(el, release, 1);
      expect(handlers.move).not.toHaveBeenCalled();
      expect(handlers.end).toHaveBeenCalledTimes(1);
    },
  );

  it('takes no press while the strip is invisible', () => {
    const el = attach(false);
    pointer(el, 'pointerdown', 1, { clientY: 250 });
    expect(handlers.begin).not.toHaveBeenCalled();
  });
});
