// @vitest-environment jsdom
import { act, useRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GdCodeDigit } from './gd-code-digit';
import { useGdDigitArrive as useNativeDigitArrive } from './use-gd-digit-arrive.native';

const motion = vi.hoisted(() => ({
  reduced: false,
  animate: vi.fn(() => Promise.resolve()),
  withTiming: vi.fn((to: number) => to),
  withDelay: vi.fn((_delay: number, to: number) => to),
  withSpring: vi.fn((to: number) => to),
}));

vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('@gymos/ui', () => ({
  GD_FORM: { cells: { digitFromScale: 0.5 } },
  GD_MS: { reduced: 120 },
  GD_SPRINGS: { control: { damping: 10 } },
  gdAnimate: motion.animate,
  gdSpringCurve: () => ({ durationMs: 416 }),
  gdSpringEasing: () => 'spring',
  useReducedMotion: () => motion.reduced,
}));
vi.mock('react-native-reanimated', () => ({
  Easing: { linear: 'linear' },
  useAnimatedStyle: (style: () => unknown) => style(),
  useSharedValue: (value: number) => useRef({ value }).current,
  withDelay: motion.withDelay,
  withSpring: motion.withSpring,
  withTiming: motion.withTiming,
}));
vi.mock('../../../gd-text', () => ({ gdText: () => ({}) }));
vi.mock('../../../use-gd-form-colors', () => ({
  useGdFormColors: () => ({ c: { ink: 'black' } }),
}));

const NativeProbe = ({ arrive, delayMs }: { arrive: boolean; delayMs: number }) => {
  useNativeDigitArrive(arrive, delayMs);
  return null;
};

let root: Root;
let host: HTMLDivElement;
const web = (arrive: boolean, delayMs: number) =>
  act(() => root.render(<GdCodeDigit digit="7" arrive={arrive} delayMs={delayMs} />));
const native = (arrive: boolean, delayMs: number) =>
  act(() => root.render(<NativeProbe arrive={arrive} delayMs={delayMs} />));

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  motion.reduced = false;
  vi.clearAllMocks();
  host = document.createElement('div');
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

describe('a code digit animates only on its own mount', () => {
  it('uses the web spring and delay from the mount, then ignores configuration changes', () => {
    web(true, 28);
    expect(motion.animate).toHaveBeenCalledExactlyOnceWith(
      host.firstElementChild,
      [
        { transform: 'scale(0.5)', opacity: 0 },
        { transform: 'none', opacity: 1 },
      ],
      { dur: 416, ease: 'spring', delay: 28 },
      { reduced: false },
    );
    motion.reduced = true;
    web(false, 56);
    web(true, 56);
    expect(motion.animate).toHaveBeenCalledTimes(1);
  });

  it('never animates a web digit initially drawn still', () => {
    web(false, 28);
    web(true, 56);
    expect(motion.animate).not.toHaveBeenCalled();
  });

  it('uses reduced motion on a new web digit without replaying after a preference change', () => {
    motion.reduced = true;
    web(true, 28);
    expect(motion.animate).toHaveBeenCalledWith(
      host.firstElementChild,
      expect.any(Array),
      expect.any(Object),
      { reduced: true },
    );
    motion.reduced = false;
    web(true, 56);
    expect(motion.animate).toHaveBeenCalledTimes(1);
  });

  it('schedules the native spring or reduced-motion fade only during the respective mount', () => {
    native(true, 28);
    expect(motion.withDelay).toHaveBeenCalledExactlyOnceWith(28, 1);
    expect(motion.withSpring).toHaveBeenCalledExactlyOnceWith(1, { damping: 10 });
    motion.reduced = true;
    native(true, 56);
    expect(motion.withSpring).toHaveBeenCalledTimes(1);
    expect(motion.withTiming).not.toHaveBeenCalled();

    act(() => root.render(null));
    native(true, 56);
    expect(motion.withTiming).toHaveBeenCalledExactlyOnceWith(1, {
      duration: 120,
      easing: 'linear',
    });
    expect(motion.withDelay).toHaveBeenCalledTimes(1);
  });
});
