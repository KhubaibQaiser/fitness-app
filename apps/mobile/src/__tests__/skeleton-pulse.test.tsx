import { act, render } from '@testing-library/react-native';
import { AccessibilityInfo, Animated } from 'react-native';
import type * as UiKit from '@gymos/ui';

jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
const subscribe = jest.spyOn(AccessibilityInfo, 'addEventListener');
const { Skeleton, SkeletonCircle, SkeletonRegion, TamaguiProvider, tamaguiConfig } =
  jest.requireActual<typeof UiKit>('@gymos/ui');

afterEach(() => {
  jest.restoreAllMocks();
});

it('shares one native pulse, responds to Reduce Motion and stops on unmount', async () => {
  const start = jest.fn();
  const stop = jest.fn();
  const loop = jest.spyOn(Animated, 'loop').mockReturnValue({ start, stop, reset: jest.fn() });
  const timing = jest.spyOn(Animated, 'timing');
  const setValue = jest.spyOn(Animated.Value.prototype, 'setValue');

  const fixture = await render(
    <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
      <SkeletonRegion label="Loading copy">
        <Skeleton width={18} height={20} />
        <Skeleton width={32} height={22} />
        <SkeletonCircle size={16} />
      </SkeletonRegion>
    </TamaguiProvider>,
  );
  expect(loop).toHaveBeenCalledTimes(1);
  expect(start).toHaveBeenCalledTimes(1);
  expect(timing.mock.calls.map(([, config]) => config)).toEqual([
    { toValue: 0.8, duration: 700, useNativeDriver: true },
    { toValue: 0.45, duration: 700, useNativeDriver: true },
  ]);

  const motionListeners = subscribe.mock.calls.filter(([event]) => event === 'reduceMotionChanged');
  expect(motionListeners.length).toBeGreaterThan(0);
  const setReducedMotion = (enabled: boolean) => {
    for (const [, listener] of motionListeners) listener(enabled);
  };

  await act(() => {
    setReducedMotion(true);
  });
  expect(stop).toHaveBeenCalledTimes(1);
  expect(start).toHaveBeenCalledTimes(1);
  expect(setValue).toHaveBeenCalledWith(0.65);

  await act(() => {
    setReducedMotion(false);
  });
  expect(loop).toHaveBeenCalledTimes(2);
  expect(start).toHaveBeenCalledTimes(2);
  await fixture.unmount();
  expect(stop).toHaveBeenCalledTimes(2);
});
