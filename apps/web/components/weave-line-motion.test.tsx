// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { WeaveLine } from '../../../packages/ui/src/components/weave-line/weave-line';

const motion = vi.hoisted(() => {
  class Value {
    setValue = vi.fn<(value: number) => void>();
  }

  return {
    Value,
    start: vi.fn(),
    stop: vi.fn(),
    timing: vi.fn<(value: Value, config: unknown) => void>(),
  };
});

vi.mock('react-native', () => ({
  Animated: {
    Value: motion.Value,
    View: ({ children }: { children: ReactNode }) => children,
    timing: motion.timing,
    sequence: vi.fn(),
    loop: () => ({ start: motion.start, stop: motion.stop }),
  },
}));
vi.mock('react-native-svg', () => ({
  Defs: 'defs',
  LinearGradient: 'linearGradient',
  Path: 'path',
  Stop: 'stop',
  Svg: 'svg',
}));
vi.mock('tamagui', () => ({
  YStack: ({ children }: { children: ReactNode }) => children,
}));
vi.mock('../../../packages/ui/src/motion/use-reduced-motion', () => ({
  useReducedMotion: () => false,
}));

afterEach(() => vi.unstubAllGlobals());

it('stops the loading pulse before restoring idle opacity on a mounted weave', () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const root = createRoot(document.createElement('div'));

  try {
    act(() => root.render(<WeaveLine id="motion" mode="loading" />));
    expect(motion.start).toHaveBeenCalledOnce();
    expect(motion.timing).toHaveBeenCalledTimes(2);
    const pulse = motion.timing.mock.calls[0]?.[0];
    if (!pulse) throw new Error('Loading did not schedule an opacity animation');
    expect(motion.timing).toHaveBeenNthCalledWith(1, pulse, {
      toValue: 0.45,
      duration: 900,
      useNativeDriver: true,
    });
    expect(motion.timing).toHaveBeenNthCalledWith(2, pulse, {
      toValue: 1,
      duration: 900,
      useNativeDriver: true,
    });
    expect(pulse.setValue).not.toHaveBeenCalled();

    act(() => root.render(<WeaveLine id="motion" mode="loading" coachVividness={0.5} />));
    expect(motion.start).toHaveBeenCalledOnce();
    expect(motion.stop).not.toHaveBeenCalled();

    act(() => root.render(<WeaveLine id="motion" mode="idle" />));
    expect(motion.stop).toHaveBeenCalledOnce();
    expect(pulse.setValue).toHaveBeenCalledExactlyOnceWith(1);
    expect(motion.stop).toHaveBeenCalledBefore(pulse.setValue);
    expect(motion.start).toHaveBeenCalledOnce();
  } finally {
    act(() => root.unmount());
  }
  expect(motion.stop).toHaveBeenCalledOnce();
});
