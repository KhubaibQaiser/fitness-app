import { beforeEach, describe, expect, it, vi } from 'vitest';
import { gdShakeFrames } from '../../../ui/src/glass-deck/gd-form-logic';
import { GD_FORM } from '../../../ui/src/glass-deck/gd-form-spec';
import { commit, fakeReact, render, resetRuntime } from './fake-react-test-runtime';

const mocks = vi.hoisted(() => ({
  leaving: { value: false },
  animate: vi.fn(),
  haptic: vi.fn(),
  reduced: { value: false },
  withTiming: vi.fn((to: number, cfg: unknown) => ({ to, cfg })),
  withSequence: vi.fn((...steps: unknown[]) => steps),
}));

vi.mock('react', async () => (await import('./fake-react-test-runtime')).fakeReact);
vi.mock('./gd-leaving-context', () => ({ useGdLeaving: () => mocks.leaving.value }));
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
  useSharedValue: (v: number) => fakeReact.useRef({ value: v }).current,
  useAnimatedStyle: (fn: () => unknown) => fn,
  withSequence: mocks.withSequence,
  withTiming: mocks.withTiming,
}));
class FakeElement {
  readonly fake = true;
}
vi.stubGlobal('Element', FakeElement);

beforeEach(() => {
  resetRuntime();
  mocks.animate.mockReset();
  mocks.haptic.mockReset();
  mocks.withSequence.mockClear();
  mocks.withTiming.mockClear();
  mocks.reduced.value = false;
  mocks.leaving.value = false;
});

describe('the web shake (doc 9.15)', () => {
  const setup = async () => {
    const { useGdShake } = await import('./use-gd-shake');
    return (trigger: number) => {
      const ref = render(() => useGdShake(trigger));
      ref.current = new FakeElement() as never;
      commit();
    };
  };

  it('does not shake on mount', async () => {
    const frame = await setup();
    frame(0);
    expect(mocks.animate).not.toHaveBeenCalled();
    expect(mocks.haptic).not.toHaveBeenCalled();
  });
  it('shakes once per rise: 0, -6, 5, -3, 2, 0 px over 360 ms, with the error haptic', async () => {
    const frame = await setup();
    frame(0);
    frame(1);
    expect(mocks.animate).toHaveBeenCalledTimes(1);
    expect(mocks.animate.mock.calls[0]?.[1]).toEqual(
      [0, -6, 5, -3, 2, 0].map((x) => ({ transform: `translateX(${x}px)` })),
    );
    expect(mocks.animate.mock.calls[0]?.[2]).toMatchObject({ dur: 360 });
    expect(mocks.haptic).toHaveBeenCalledWith('error');
    frame(1);
    expect(mocks.animate).toHaveBeenCalledTimes(1);
    frame(2);
    expect(mocks.animate).toHaveBeenCalledTimes(2);
  });
  it('does not shake when only reduced motion changes', async () => {
    const frame = await setup();
    frame(0);
    frame(1);
    mocks.animate.mockClear();
    mocks.haptic.mockClear();
    mocks.reduced.value = true;
    frame(1);
    expect(mocks.animate).not.toHaveBeenCalled();
    expect(mocks.haptic).not.toHaveBeenCalled();
  });
  it('a fall does not shake, and the next rise does', async () => {
    const frame = await setup();
    frame(0);
    frame(2);
    mocks.animate.mockClear();
    frame(0);
    expect(mocks.animate).not.toHaveBeenCalled();
    frame(1);
    expect(mocks.animate).toHaveBeenCalledTimes(1);
  });
  it('under reduced motion: no frames, the haptic still fires (owner, 2026-12-07)', async () => {
    const frame = await setup();
    mocks.reduced.value = true;
    frame(0);
    frame(1);
    expect(mocks.animate).not.toHaveBeenCalled();
    expect(mocks.haptic).toHaveBeenCalledWith('error');
  });
});

describe('the native shake (doc 9.15, 10.8)', () => {
  const setup = async () => {
    const { useGdShake } = await import('./use-gd-shake.native');
    return (trigger: number) => {
      render(() => useGdShake(trigger));
      commit();
    };
  };

  it('does not shake on mount', async () => {
    const frame = await setup();
    frame(0);
    expect(mocks.withSequence).not.toHaveBeenCalled();
    expect(mocks.haptic).not.toHaveBeenCalled();
  });
  it('a rise runs five 72 ms steps with the doc bezier and the haptic; a fall does nothing', async () => {
    const frame = await setup();
    frame(0);
    frame(1);
    expect(mocks.withSequence).toHaveBeenCalledTimes(1);
    expect(mocks.withTiming.mock.calls.map((c) => c[0])).toEqual([-6, 5, -3, 2, 0]);
    expect(mocks.withTiming.mock.calls[0]?.[1]).toMatchObject({
      duration: 72,
      easing: 'bezier(0.3,0.7,0.4,1)',
    });
    expect(mocks.haptic).toHaveBeenCalledTimes(1);
    frame(0);
    expect(mocks.withSequence).toHaveBeenCalledTimes(1);
  });
  it('under reduced motion: the haptic, no steps', async () => {
    const frame = await setup();
    mocks.reduced.value = true;
    frame(0);
    frame(1);
    expect(mocks.withSequence).not.toHaveBeenCalled();
    expect(mocks.haptic).toHaveBeenCalledTimes(1);
  });
});

describe('the native shake inside the leaving copy of an exchange (doc 9.10)', () => {
  it('a rise neither shakes nor buzzes there', async () => {
    const { useGdShake } = await import('./use-gd-shake.native');
    mocks.leaving.value = true;
    render(() => useGdShake(0));
    commit();
    render(() => useGdShake(1));
    commit();
    expect(mocks.withSequence).not.toHaveBeenCalled();
    expect(mocks.haptic).not.toHaveBeenCalled();
  });
});
