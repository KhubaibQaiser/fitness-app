// @vitest-environment jsdom
import { act, createElement, useRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { gdShakeFrames } from '../../../../ui/src/glass-deck/gd-form-logic';
import { GD_FORM } from '../../../../ui/src/glass-deck/gd-form-spec';
import { GdShake } from './gd-shake';
import { useGdShake as useNativeShake } from './use-gd-shake.native';

const mocks = vi.hoisted(() => ({
  leaving: { value: false },
  animate: vi.fn(),
  haptic: vi.fn(),
  reduced: { value: false },
  withTiming: vi.fn((to: number, cfg: unknown) => ({ to, cfg })),
  withSequence: vi.fn((...steps: unknown[]) => steps),
}));

vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('../gd-leaving-context', () => ({ useGdLeaving: () => mocks.leaving.value }));
vi.mock('@gymos/platform', () => ({ haptic: mocks.haptic }));
vi.mock('@gymos/ui', () => ({
  cssBezier: (p: number[]) => `bezier(${p.join(',')})`,
  GD_FORM,
  gdAnimate: mocks.animate,
  gdShakeFrames,
  useReducedMotion: () => mocks.reduced.value,
}));
vi.mock('react-native-reanimated', () => ({
  Easing: { bezier: (...p: number[]) => `bezier(${p.join(',')})` },
  useSharedValue: (v: number) => useRef({ value: v }).current,
  useAnimatedStyle: (fn: () => unknown) => fn,
  withSequence: mocks.withSequence,
  withTiming: mocks.withTiming,
}));

let root: Root;

const NativeShakeProbe = ({ trigger }: { trigger: number }) => {
  useNativeShake(trigger);
  return null;
};

const showWeb = (trigger: number) =>
  act(() => root.render(createElement(GdShake, { trigger, children: null })));
const showNative = (trigger: number) =>
  act(() => root.render(createElement(NativeShakeProbe, { trigger })));

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  root = createRoot(document.createElement('div'));
  mocks.animate.mockReset();
  mocks.haptic.mockReset();
  mocks.withSequence.mockClear();
  mocks.withTiming.mockClear();
  mocks.reduced.value = false;
  mocks.leaving.value = false;
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

describe('the web shake (doc 9.15)', () => {
  it('does not shake on mount', () => {
    showWeb(0);
    expect(mocks.animate).not.toHaveBeenCalled();
    expect(mocks.haptic).not.toHaveBeenCalled();
  });
  it('shakes once per rise: 0, -6, 5, -3, 2, 0 px over 360 ms, with the error haptic', () => {
    showWeb(0);
    showWeb(1);
    expect(mocks.animate).toHaveBeenCalledTimes(1);
    expect(mocks.animate.mock.calls[0]?.[1]).toEqual(
      [0, -6, 5, -3, 2, 0].map((x) => ({ transform: `translateX(${x}px)` })),
    );
    expect(mocks.animate.mock.calls[0]?.[2]).toMatchObject({ dur: 360 });
    expect(mocks.haptic).toHaveBeenCalledWith('error');
    showWeb(1);
    expect(mocks.animate).toHaveBeenCalledTimes(1);
    showWeb(2);
    expect(mocks.animate).toHaveBeenCalledTimes(2);
  });
  it('does not shake when only reduced motion changes', () => {
    showWeb(0);
    showWeb(1);
    mocks.animate.mockClear();
    mocks.haptic.mockClear();
    mocks.reduced.value = true;
    showWeb(1);
    expect(mocks.animate).not.toHaveBeenCalled();
    expect(mocks.haptic).not.toHaveBeenCalled();
  });
  it('a fall does not shake, and the next rise does', () => {
    showWeb(0);
    showWeb(2);
    mocks.animate.mockClear();
    showWeb(0);
    expect(mocks.animate).not.toHaveBeenCalled();
    showWeb(1);
    expect(mocks.animate).toHaveBeenCalledTimes(1);
  });
  it('under reduced motion: no frames, the haptic still fires (owner, 2026-12-07)', () => {
    mocks.reduced.value = true;
    showWeb(0);
    showWeb(1);
    expect(mocks.animate).not.toHaveBeenCalled();
    expect(mocks.haptic).toHaveBeenCalledWith('error');
  });
});

describe('the native shake (doc 9.15, 10.8)', () => {
  it('does not shake on mount', () => {
    showNative(0);
    expect(mocks.withSequence).not.toHaveBeenCalled();
    expect(mocks.haptic).not.toHaveBeenCalled();
  });
  it('a rise runs five 72 ms steps with the doc bezier and the haptic; a fall does nothing', () => {
    showNative(0);
    showNative(1);
    expect(mocks.withSequence).toHaveBeenCalledTimes(1);
    expect(mocks.withTiming.mock.calls.map((c) => c[0])).toEqual([-6, 5, -3, 2, 0]);
    expect(mocks.withTiming.mock.calls[0]?.[1]).toMatchObject({
      duration: 72,
      easing: 'bezier(0.3,0.7,0.4,1)',
    });
    expect(mocks.haptic).toHaveBeenCalledTimes(1);
    showNative(0);
    expect(mocks.withSequence).toHaveBeenCalledTimes(1);
  });
  it('under reduced motion: the haptic, no steps', () => {
    mocks.reduced.value = true;
    showNative(0);
    showNative(1);
    expect(mocks.withSequence).not.toHaveBeenCalled();
    expect(mocks.haptic).toHaveBeenCalledTimes(1);
  });
});

describe('the native shake inside the leaving copy of an exchange (doc 9.10)', () => {
  it('a rise neither shakes nor buzzes there', () => {
    mocks.leaving.value = true;
    showNative(0);
    showNative(1);
    expect(mocks.withSequence).not.toHaveBeenCalled();
    expect(mocks.haptic).not.toHaveBeenCalled();
  });
});
