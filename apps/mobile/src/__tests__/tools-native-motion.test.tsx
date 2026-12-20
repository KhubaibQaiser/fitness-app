import { renderHook } from '@testing-library/react-native';
import type * as Reanimated from 'react-native-reanimated';
import { ReduceMotion, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { useToolsNativeMotion } from '@gymos/app/features/tools-deck/use-tools-native-motion.native';
import type { ToolsCalc } from '@gymos/app/features/tools-deck/use-tools-screen';
import { GD_MS, GD_SPRINGS } from '@gymos/ui';

// Reanimated's jest mock settles every animation at once; spy on its builders to read the motion asked for.
jest.mock('react-native-reanimated', () => {
  const actual = jest.requireActual<typeof Reanimated>('react-native-reanimated');
  return {
    ...actual,
    withSpring: jest.fn(actual.withSpring),
    withTiming: jest.fn(actual.withTiming),
    withDelay: jest.fn(actual.withDelay),
  };
});

type Props = { ready: boolean; arrival: number; calc: ToolsCalc; reduced: boolean };
const start: Props = { ready: false, arrival: 1, calc: 'tdee', reduced: false };
const draw = (p: Props) => renderHook((q: Props) => useToolsNativeMotion(q), { initialProps: p });
const layout = { ...GD_SPRINGS.layout, reduceMotion: ReduceMotion.Never };
const delays = () => jest.mocked(withDelay).mock.calls.map(([ms]) => ms);
beforeEach(() => jest.clearAllMocks());

describe('Tools on native: the entrance and a calculator change (design 7.1, 7.3)', () => {
  it('rises the plate, the results and the inputs on the layout spring, 40 ms apart, once the numbers are in', async () => {
    const { rerender } = await draw(start);
    expect(withSpring).not.toHaveBeenCalled();
    await rerender({ ...start, ready: true });
    expect(delays()).toEqual([0, 40, 80]);
    expect(jest.mocked(withSpring).mock.calls.map(([to, cfg]) => [to, cfg])).toEqual([
      [1, layout],
      [1, layout],
      [1, layout],
    ]);
  });

  it('rises again each time the screen arrives, and not on a re-render', async () => {
    const { rerender } = await draw({ ...start, ready: true });
    jest.clearAllMocks();
    await rerender({ ...start, ready: true });
    expect(withDelay).not.toHaveBeenCalled();
    await rerender({ ...start, ready: true, arrival: 2 });
    expect(delays()).toEqual([0, 40, 80]);
  });

  it('reduced motion: the entrance is a 120 ms fade, a change cuts', async () => {
    const { result, rerender } = await draw({ ...start, ready: true, reduced: true });
    expect(withSpring).not.toHaveBeenCalled();
    expect(jest.mocked(withTiming).mock.calls.map(([to, cfg]) => [to, cfg?.duration])).toEqual([
      [1, GD_MS.reduced],
      [1, GD_MS.reduced],
      [1, GD_MS.reduced],
    ]);
    await rerender({ ...start, ready: true, reduced: true, calc: 'bmi' });
    expect(result.current.wellEntering(0)).toBeUndefined();
    expect(result.current.heroEntering).toBeUndefined();
    expect(result.current.resize).toBeUndefined();
  });

  it('a calculator change, and only a change, gives the new wells, the hero and the working their entrances', async () => {
    const { result, rerender } = await draw({ ...start, ready: true });
    expect(result.current.wellEntering(0)).toBeUndefined();
    expect(result.current.heroEntering).toBeUndefined();
    expect(result.current.resize).toBeDefined();
    await rerender({ ...start, ready: true, calc: 'bmi' });
    expect(result.current.wellEntering(0)).toBeInstanceOf(Function);
    expect(result.current.heroEntering).toBeInstanceOf(Function);
    expect(result.current.workingEntering).toBeInstanceOf(Function);
  });
});
