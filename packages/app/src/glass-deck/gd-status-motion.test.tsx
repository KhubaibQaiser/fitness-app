// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GdEmptyEnter } from './gd-empty-enter/gd-empty-enter';
import { GdSkeletonBlock } from './gd-skeleton-block/gd-skeleton-block';

const motion = vi.hoisted(() => ({
  reduced: false,
  arrive: vi.fn(() => Promise.resolve()),
  cancel: vi.fn(),
  breathe: vi.fn(),
}));

vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('@gymos/ui', () => ({
  cssBezier: () => 'ease',
  GD_BEZIER: {},
  GD_EMPTY_NOTE: { scaleFrom: 0.96 },
  GD_MS: { move: 240, card: 440 },
  GD_RADIUS_ROUND: 999,
  GD_SKELETON: { breathOpacity: 0.35, breathMs: 1300, radius: 8 },
  gdAnimate: motion.arrive,
  useGdColors: () => ({ field: 'white' }),
  useReducedMotion: () => motion.reduced,
}));

const originalAnimate = Object.getOwnPropertyDescriptor(Element.prototype, 'animate');
let root: Root;
let host: HTMLDivElement;
const showSkeleton = () => act(() => root.render(<GdSkeletonBlock width={24} height={8} />));
const showEmpty = () => act(() => root.render(<GdEmptyEnter>Empty</GdEmptyEnter>));

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  motion.reduced = false;
  motion.arrive.mockClear();
  motion.cancel.mockClear();
  motion.breathe.mockReset().mockReturnValue({ cancel: motion.cancel });
  Object.defineProperty(Element.prototype, 'animate', {
    configurable: true,
    value: motion.breathe,
  });
  host = document.createElement('div');
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  if (originalAnimate === undefined) Reflect.deleteProperty(Element.prototype, 'animate');
  else Object.defineProperty(Element.prototype, 'animate', originalAnimate);
  vi.unstubAllGlobals();
});

describe('status motion', () => {
  it('starts one skeleton breath, cancels when motion is reduced, and restarts when restored', () => {
    showSkeleton();
    expect(motion.breathe).toHaveBeenCalledExactlyOnceWith([{ opacity: 1 }, { opacity: 0.35 }], {
      duration: 1300,
      easing: 'ease-in-out',
      iterations: Infinity,
      direction: 'alternate',
    });

    showSkeleton();
    expect(motion.breathe).toHaveBeenCalledTimes(1);

    motion.reduced = true;
    showSkeleton();
    expect(motion.cancel).toHaveBeenCalledTimes(1);
    expect(motion.breathe).toHaveBeenCalledTimes(1);

    motion.reduced = false;
    showSkeleton();
    expect(motion.breathe).toHaveBeenCalledTimes(2);

    act(() => root.render(null));
    expect(motion.cancel).toHaveBeenCalledTimes(2);
  });

  it('runs the empty arrival only once on a mounted note', () => {
    motion.reduced = true;
    showEmpty();
    const node = host.firstElementChild;
    expect(node).toBeInstanceOf(Element);
    expect(motion.arrive).toHaveBeenNthCalledWith(
      1,
      node,
      [{ opacity: 0 }, { opacity: 1 }],
      { dur: 240, ease: 'ease' },
      { reduced: true },
    );
    expect(motion.arrive).toHaveBeenNthCalledWith(
      2,
      node,
      [{ transform: 'scale(0.96)' }, { transform: 'none' }],
      { dur: 440, ease: 'ease' },
      { reduced: true },
    );

    motion.reduced = false;
    showEmpty();
    expect(motion.arrive).toHaveBeenCalledTimes(2);

    act(() => root.render(null));
    showEmpty();
    expect(motion.arrive).toHaveBeenCalledTimes(4);
    expect(motion.arrive).toHaveBeenLastCalledWith(
      host.firstElementChild,
      [{ transform: 'scale(0.96)' }, { transform: 'none' }],
      { dur: 440, ease: 'ease' },
      { reduced: false },
    );
  });
});
