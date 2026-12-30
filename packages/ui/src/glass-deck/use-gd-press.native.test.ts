import { beforeEach, describe, expect, it, vi } from 'vitest';

const mock = vi.hoisted((): { reduced: boolean; calls: string[]; shared: { value: number }[] } => ({
  reduced: false,
  calls: [],
  shared: [],
}));

vi.mock('../motion/use-reduced-motion', () => ({ useReducedMotion: () => mock.reduced }));
vi.mock('react-native-reanimated', () => ({
  Easing: { bezier: (...p: number[]) => `bezier(${p.join(',')})` },
  useSharedValue: (v: number) => {
    const sv = {
      value: v,
      set(value: number) {
        this.value = value;
      },
    };
    mock.shared.push(sv);
    return sv;
  },
  useAnimatedStyle: (fn: () => unknown) => fn,
  withTiming: (to: number, config: unknown) => {
    mock.calls.push(`timing ${to} ${JSON.stringify(config)}`);
    return to;
  },
  withSpring: (to: number, config: unknown) => {
    mock.calls.push(`spring ${to} ${JSON.stringify(config)}`);
    return to;
  },
}));

const { useGdPress } = await import('./use-gd-press.native');

beforeEach(() => {
  mock.calls = [];
  mock.shared = [];
});

describe('native press', () => {
  it('in: 80 ms ease-out to .96; out: the control spring, mass 1', () => {
    mock.reduced = false;
    const press = useGdPress();
    press.onPressIn();
    expect(mock.shared[0]?.value).toBe(0.96);
    press.onPressOut();
    expect(mock.shared[0]?.value).toBe(1);
    expect(mock.calls).toEqual([
      'timing 0.96 {"duration":80,"easing":"bezier(0,0,0.58,1)"}',
      'spring 1 {"stiffness":380,"damping":32,"mass":1}',
    ]);
  });
  it('reduced: dims to .8 over 120 ms and never touches scale', () => {
    mock.reduced = true;
    const press = useGdPress();
    press.onPressIn();
    expect(mock.shared[1]?.value).toBe(0.8);
    press.onPressOut();
    expect(mock.shared[1]?.value).toBe(1);
    expect(mock.calls).toEqual(['timing 0.8 {"duration":120}', 'timing 1 {"duration":120}']);
    expect(mock.shared[0]?.value).toBe(1);
  });
});
