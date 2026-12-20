import { renderHook } from '@testing-library/react-native';
import { useLayoutEffect } from 'react';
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

type Props = {
  ready: boolean;
  arrival: number;
  focused: boolean;
  calc: ToolsCalc;
  reduced: boolean;
};
const start: Props = { ready: false, arrival: 1, focused: true, calc: 'tdee', reduced: false };
// Every committed render's result (a layout effect runs once per commit, before paint), so a test reads the
// render that mounts the new calculator's blocks, not the last one. A render React discards for a state update
// made while rendering is not committed, and its output reaches no child
// (https://react.dev/reference/react/useState#storing-information-from-previous-renders).
let renders: { calc: ToolsCalc; hero: boolean }[] = [];
const draw = (p: Props) =>
  renderHook(
    (q: Props) => {
      const motion = useToolsNativeMotion(q);
      const hero = motion.heroEntering !== undefined;
      useLayoutEffect(() => {
        renders.push({ calc: q.calc, hero });
      });
      return motion;
    },
    { initialProps: p },
  );
const layout = { ...GD_SPRINGS.layout, reduceMotion: ReduceMotion.Never };
const delays = () => jest.mocked(withDelay).mock.calls.map(([ms]) => ms);
const delayMotion = () => jest.mocked(withDelay).mock.calls.map(([, , reduce]) => reduce);
beforeEach(() => {
  jest.clearAllMocks();
  renders = [];
});

describe('Tools on native: the entrance and a calculator change (design 7.1, 7.3)', () => {
  it('starts the blocks at nothing when the numbers are already in, so the first frame never shows them settled', async () => {
    const { result } = await draw({ ...start, ready: true });
    // Reanimated's mock reads an animated style's value at once: the entrance has settled it to 1 by now,
    // so the start is read from the first spring's call: it rises from 0.
    expect(result.current.plateStyle).toBeDefined();
    expect(withSpring).toHaveBeenCalledWith(1, layout);
  });

  it('puts the blocks back to nothing while the screen is away, so an arrival rises from there', async () => {
    const { rerender } = await draw({ ...start, ready: true });
    jest.clearAllMocks();
    await rerender({ ...start, ready: true, focused: false });
    expect(withSpring).not.toHaveBeenCalled();
    await rerender({ ...start, ready: true, focused: true, arrival: 2 });
    expect(delays()).toEqual([0, 40, 80]);
  });

  it('rises the plate, the results and the inputs on the layout spring, 40 ms apart, once the numbers are in', async () => {
    const { rerender } = await draw(start);
    expect(withSpring).not.toHaveBeenCalled();
    await rerender({ ...start, ready: true });
    expect(delays()).toEqual([0, 40, 80]);
    // The app picks the reduced motion itself (10.6): the delays must not cut it again for the system setting.
    expect(delayMotion()).toEqual([ReduceMotion.Never, ReduceMotion.Never, ReduceMotion.Never]);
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
    // The first render with the new calculator mounts its blocks, so it must already carry their entrances.
    expect(renders.find((r) => r.calc === 'bmi')).toEqual({ calc: 'bmi', hero: true });
    expect(result.current.wellEntering(0)).toBeInstanceOf(Function);
    expect(result.current.heroEntering).toBeInstanceOf(Function);
    expect(result.current.workingEntering).toBeInstanceOf(Function);
  });
});
