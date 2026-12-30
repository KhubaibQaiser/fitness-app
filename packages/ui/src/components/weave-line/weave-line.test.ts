import type * as React from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { WeaveLine, type WeaveLineMode } from './weave-line';

const motion = vi.hoisted(() => {
  const effects: React.EffectCallback[] = [];
  return {
    effects,
    reduced: false,
    startPulse: vi.fn(),
    stopPulse: vi.fn(),
    setOpacity: vi.fn(),
    setDrawn: vi.fn(),
  };
});

vi.mock('react', async (actual) => ({
  ...(await actual<typeof React>()),
  useEffect: (effect: React.EffectCallback) => {
    motion.effects.push(effect);
  },
  useState: (initial: number | (() => unknown)) => [
    typeof initial === 'function' ? initial() : initial,
    motion.setDrawn,
  ],
}));
vi.mock('react-native', () => ({
  AccessibilityInfo: {
    isReduceMotionEnabled: () => Promise.resolve(true),
    addEventListener: () => ({ remove: vi.fn() }),
  },
  Animated: {
    Value: class {
      setValue = motion.setOpacity;
    },
    View: 'div',
    timing: vi.fn(),
    sequence: vi.fn(),
    loop: () => ({ start: motion.startPulse, stop: motion.stopPulse }),
  },
}));
vi.mock('react-native-svg', () => ({
  Defs: 'defs',
  LinearGradient: 'linearGradient',
  Path: 'path',
  Stop: 'stop',
  Svg: 'svg',
}));
vi.mock('tamagui', () => ({ YStack: 'div' }));
vi.mock('../../motion/use-reduced-motion', () => ({ useReducedMotion: () => motion.reduced }));

const requestFrame = vi.fn(() => 19);
const cancelFrame = vi.fn();

const runEffects = (mode: WeaveLineMode) => {
  WeaveLine({ id: 'test', mode });
  const cleanups = motion.effects.splice(0).map((effect) => effect());
  return () => {
    for (const cleanup of cleanups) cleanup?.();
  };
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('requestAnimationFrame', requestFrame);
  vi.stubGlobal('cancelAnimationFrame', cancelFrame);
  motion.reduced = false;
});

afterEach(() => vi.unstubAllGlobals());

it('does not start the splash draw or loading pulse when motion is reduced', () => {
  motion.reduced = true;
  runEffects('splash')();
  runEffects('loading')();
  expect(requestFrame).not.toHaveBeenCalled();
  expect(motion.startPulse).not.toHaveBeenCalled();
  expect(motion.setOpacity).toHaveBeenCalledWith(1);
});

it('runs the requested animation and cleans it up when motion is allowed', () => {
  const stopSplash = runEffects('splash');
  expect(requestFrame).toHaveBeenCalledOnce();
  stopSplash();
  expect(cancelFrame).toHaveBeenCalledWith(19);

  const stopLoading = runEffects('loading');
  expect(motion.startPulse).toHaveBeenCalledOnce();
  stopLoading();
  expect(motion.stopPulse).toHaveBeenCalledOnce();
});

it('restores the full draw after a splash is interrupted', () => {
  const stopSplash = runEffects('splash');
  expect(motion.setDrawn).toHaveBeenLastCalledWith(0);
  stopSplash();
  motion.reduced = true;
  runEffects('splash')();
  expect(cancelFrame).toHaveBeenCalledWith(19);
  expect(requestFrame).toHaveBeenCalledOnce();
  expect(motion.setDrawn).toHaveBeenLastCalledWith(1);
});
