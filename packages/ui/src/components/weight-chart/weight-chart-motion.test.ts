import { Children, isValidElement, type ReactNode } from 'react';
import type * as React from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { WeightChart } from './weight-chart';

const motion = vi.hoisted(() => {
  const effects: (() => (() => void) | undefined)[] = [];
  return { reduced: false, effects };
});

vi.mock('react', async (original) => ({
  ...(await original<typeof React>()),
  useEffect(effect: () => (() => void) | undefined) {
    motion.effects.push(effect);
  },
  useId: () => 'chart-test',
  useMemo: (compute: () => unknown) => compute(),
  useRef: (current: unknown) => ({ current }),
  useState: (initial: unknown) => [initial, () => undefined],
}));
vi.mock('react-native', () => ({
  AccessibilityInfo: {
    isReduceMotionEnabled: () => new Promise<boolean>(() => undefined),
    addEventListener: () => ({ remove: () => undefined }),
  },
}));
vi.mock('react-native-svg', () => ({
  Circle: 'circle',
  Defs: 'defs',
  Line: 'line',
  LinearGradient: 'linearGradient',
  Path: 'path',
  Stop: 'stop',
  Svg: 'svg',
  Text: 'text',
}));
vi.mock('tamagui', () => ({ Text: 'span', XStack: 'div', YStack: 'div' }));
vi.mock('../../motion/use-reduced-motion', () => ({ useReducedMotion: () => motion.reduced }));
vi.mock('../hit-target', () => ({ HitTarget: 'button' }));
vi.mock('../muted', () => ({ Muted: 'span' }));
vi.mock('../use-theme-colours', () => ({
  useThemeColours: (keys: string[]) => Object.fromEntries(keys.map((key) => [key, '#000'])),
}));

const drawChart = () =>
  WeightChart({
    points: [
      { t: 0, weightKg: 80 },
      { t: 86_400_000, weightKg: 79 },
    ],
  });

const pathDashOffsets = (node: ReactNode): number[] =>
  Children.toArray(node).flatMap((child) => {
    if (!isValidElement<{ children?: ReactNode; strokeDashoffset?: number }>(child)) return [];
    const { children, strokeDashoffset } = child.props;
    return child.type === 'path' && strokeDashoffset !== undefined
      ? [strokeDashoffset]
      : pathDashOffsets(children);
  });

beforeEach(() => {
  motion.effects.length = 0;
  motion.reduced = false;
  vi.stubGlobal(
    'requestAnimationFrame',
    vi.fn(() => 42),
  );
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
});

afterEach(() => vi.unstubAllGlobals());

it('draws the full trend on the first render when reduced motion is already known', () => {
  motion.reduced = true;
  const chart = drawChart();
  for (const effect of motion.effects) effect();

  expect(pathDashOffsets(chart)).toEqual([0]);
  expect(requestAnimationFrame).not.toHaveBeenCalled();
});

it('starts and cancels the entrance animation when motion is enabled', () => {
  const offsets = pathDashOffsets(drawChart());
  expect(offsets).toHaveLength(1);
  expect(offsets[0]).toBeGreaterThan(0);

  const cleanups = motion.effects.map((effect) => effect());
  expect(requestAnimationFrame).toHaveBeenCalledOnce();
  for (const cleanup of cleanups) cleanup?.();
  expect(cancelAnimationFrame).toHaveBeenCalledExactlyOnceWith(42);
});
