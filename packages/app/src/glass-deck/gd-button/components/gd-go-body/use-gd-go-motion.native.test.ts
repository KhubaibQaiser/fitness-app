// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { gdGoState } from '../../../../../../ui/src/glass-deck/gd-form-logic';
import { GD_FORM } from '../../../../../../ui/src/glass-deck/gd-form-spec';
import { GD_MS, GD_SPRINGS } from '../../../../../../ui/src/glass-deck/gd-motion';
import { GdLeavingContext } from '../../../gd-leaving-context';
import { useGdGoMotion } from './use-gd-go-motion.native';

const mocks = vi.hoisted(() => ({
  haptic: vi.fn(),
  withSpring: vi.fn((to: number) => ({ spring: to })),
  withTiming: vi.fn((to: number) => ({ timing: to })),
}));

vi.mock('@gymos/platform', () => ({ haptic: mocks.haptic }));
vi.mock('@gymos/ui', () => ({ GD_FORM, GD_MS, GD_SPRINGS }));
vi.mock('react-native-reanimated', async () => {
  const { useRef } = await import('react');
  return {
    cancelAnimation: () => undefined,
    Easing: { linear: 'linear', bezier: () => 'bezier' },
    useAnimatedProps: (fn: () => unknown) => fn,
    useAnimatedStyle: (fn: () => unknown) => fn,
    useSharedValue: (value: unknown) => useRef({ value }).current,
    withDelay: (_ms: number, value: unknown) => value,
    withRepeat: (value: unknown) => value,
    withSpring: mocks.withSpring,
    withTiming: mocks.withTiming,
  };
});

let root: Root | null;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.useFakeTimers();
  root = createRoot(document.createElement('section'));
  mocks.haptic.mockClear();
  mocks.withSpring.mockClear();
  mocks.withTiming.mockClear();
});
afterEach(() => {
  act(() => root?.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

type Phase = 'idle' | 'waiting' | 'success';
const Harness = ({ phase, reduced }: { phase: Phase; reduced: boolean }) => {
  // A new state object every render, as in the form's waiting primary.
  useGdGoMotion(gdGoState(phase, reduced), reduced);
  return null;
};

const frame = (phase: Phase, reduced = false, leaving = false) => {
  act(() =>
    root?.render(
      createElement(
        GdLeavingContext.Provider,
        { value: leaving },
        createElement(Harness, { phase, reduced }),
      ),
    ),
  );
};
const advance = (ms: number) => {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
};

describe('the waiting primary on native (doc 9.14, 10.7)', () => {
  it('fires the success haptic once, as the check starts to draw (140 ms in)', () => {
    frame('waiting');
    frame('success');
    advance(139);
    expect(mocks.haptic).not.toHaveBeenCalled();
    advance(1);
    expect(mocks.haptic).toHaveBeenCalledExactlyOnceWith('success');
    frame('success');
    advance(1000);
    expect(mocks.haptic).toHaveBeenCalledOnce();
  });

  it('keeps the original success cue when the motion preference changes during the wait', () => {
    frame('waiting');
    frame('success');
    advance(70);
    frame('success', true);
    advance(69);
    expect(mocks.haptic).not.toHaveBeenCalled();
    advance(1);
    expect(mocks.haptic).toHaveBeenCalledExactlyOnceWith('success');
  });

  it('does not buzz while idle or waiting', () => {
    frame('idle');
    frame('waiting');
    advance(1000);
    expect(mocks.haptic).not.toHaveBeenCalled();
  });

  it('fires the reduced-motion haptic without delay', () => {
    frame('waiting', true);
    frame('success', true);
    advance(0);
    expect(mocks.haptic).toHaveBeenCalledOnce();
  });

  it('does not restart the label spring or fades on a render with the same phase', () => {
    frame('waiting');
    const springs = mocks.withSpring.mock.calls.length;
    const timings = mocks.withTiming.mock.calls.length;
    frame('waiting');
    frame('waiting');
    expect(mocks.withSpring.mock.calls).toHaveLength(springs);
    expect(mocks.withTiming.mock.calls).toHaveLength(timings);
  });

  it('does not buzz inside the leaving copy of an exchange', () => {
    frame('waiting', false, true);
    frame('success', false, true);
    advance(1000);
    expect(mocks.haptic).not.toHaveBeenCalled();
  });

  it('cancels a pending success haptic on unmount', () => {
    frame('waiting');
    frame('success');
    act(() => root?.unmount());
    root = null;
    advance(140);
    expect(mocks.haptic).not.toHaveBeenCalled();
  });
});
