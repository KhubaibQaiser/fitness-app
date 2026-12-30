// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { View } from 'react-native';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { activeKey, thumbPlace } from '../../../../ui/src/glass-deck/gd-thumb-maths';
import { gdSegmentBoxes } from './components/gd-thumb/gd-thumb-measure';
import { useGdSegmented } from './use-gd-segmented';

vi.mock('react-native', () => ({ View: 'section' }));
vi.mock('@gymos/ui', () => ({ activeKey, thumbPlace, isRtl: () => false }));

const DOCK = {
  track: { offsetWidth: 358 },
  a: { offsetLeft: 4, offsetTop: 4, offsetWidth: 70, offsetHeight: 56 },
  b: { offsetLeft: 74, offsetTop: 4, offsetWidth: 70, offsetHeight: 56 },
};
const SIDEBAR = {
  track: { offsetWidth: 216 },
  a: { offsetLeft: 12, offsetTop: 84, offsetWidth: 192, offsetHeight: 48 },
  b: { offsetLeft: 12, offsetTop: 136, offsetWidth: 192, offsetHeight: 48 },
};
type Offsets = Partial<Record<'offsetLeft' | 'offsetTop' | 'offsetWidth' | 'offsetHeight', number>>;
const frames = new Map<number, FrameRequestCallback>();
let geometry: Record<string, Offsets>;
let root: Root;
let host: HTMLElement;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  host = document.createElement('section');
  root = createRoot(host);
  geometry = DOCK;
  frames.clear();
  let frame = 0;
  vi.stubGlobal('requestAnimationFrame', (run: FrameRequestCallback) => {
    frame += 1;
    frames.set(frame, run);
    return frame;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => {
    frames.delete(id);
  });
  for (const offset of ['offsetLeft', 'offsetTop', 'offsetWidth', 'offsetHeight'] as const) {
    vi.spyOn(HTMLElement.prototype, offset, 'get').mockImplementation(function observeOffset(
      this: HTMLElement,
    ) {
      return geometry[this.id]?.[offset] ?? 0;
    });
  }
});
afterEach(() => {
  act(() => root.unmount());
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const keys = ['a', 'b'] as const;
const Harness = ({ selected }: { selected: string }) => {
  const segment = useGdSegmented(keys, selected);
  return createElement(
    View,
    { id: 'track', ref: segment.track },
    createElement('button', { id: 'a', role: 'button' }),
    createElement('button', { id: 'b', role: 'button' }),
    createElement('output', {
      'data-x': segment.place.x,
      'data-y': segment.place.y,
      'data-width': segment.place.width,
      'data-height': segment.place.height,
      'data-opacity': segment.place.opacity,
      'data-jump': segment.jump,
    }),
  );
};

const draw = (selected: string) => {
  act(() => root.render(createElement(Harness, { selected })));
};
const read = () => {
  const output = host.querySelector('output');
  if (output === null) throw new Error('Segmented control is not mounted');
  return {
    place: {
      x: Number(output.dataset.x),
      y: Number(output.dataset.y),
      width: Number(output.dataset.width),
      height: Number(output.dataset.height),
      opacity: Number(output.dataset.opacity),
    },
    jump: output.dataset.jump === 'true',
  };
};
const advanceFrame = () => {
  const pending = [...frames.values()];
  frames.clear();
  act(() => pending.forEach((run) => run(16)));
};

describe("a segmented control's thumb on its first frame (9.1; 9.33's 1024 switch)", () => {
  it('leaves layout measurement to native views without DOM queries', () => {
    class NativeView {
      readonly offsetWidth = 0;
    }
    vi.stubGlobal('HTMLElement', NativeView);

    expect(gdSegmentBoxes(new NativeView(), keys)).toBeNull();
  });

  it('places the current item before the first frame, with no transition', () => {
    geometry = SIDEBAR;
    draw('a');
    expect(read().place).toMatchObject({ x: 12, y: 84, width: 192, height: 48, opacity: 1 });
    expect(read().jump).toBe(true);
    advanceFrame();
    expect(read().jump).toBe(false);
  });

  it('places the thumb without a transition when the track layout changes under it', () => {
    draw('b');
    expect(read().place).toMatchObject({ x: 74, y: 4, width: 70, height: 56 });
    advanceFrame();
    expect(read().jump).toBe(false);

    geometry = SIDEBAR;
    draw('b');
    expect(read().place).toMatchObject({ x: 12, y: 136, width: 192, height: 48 });
    expect(read().jump).toBe(true);
    advanceFrame();
    expect(read().jump).toBe(false);
  });
});
