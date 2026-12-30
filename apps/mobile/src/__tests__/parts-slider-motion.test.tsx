import { renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import type * as Reanimated from 'react-native-reanimated';
import { ReduceMotion, withSpring } from 'react-native-reanimated';
import { useGdSliderTouch } from '@gymos/app/glass-deck/gd-slider/use-gd-slider-touch.native';
import { GD_SPRINGS, tamaguiConfig, TamaguiProvider, useReducedMotion } from '@gymos/ui';

// Reanimated's jest mock settles every animation at once; spy on its spring to read the motion asked for.
jest.mock('react-native-reanimated', () => {
  const actual = jest.requireActual<typeof Reanimated>('react-native-reanimated');
  return { ...actual, withSpring: jest.fn(actual.withSpring) };
});
jest.mock('@gymos/ui', () => ({
  ...jest.requireActual<object>('@gymos/ui'),
  useReducedMotion: jest.fn(() => false),
}));

const wrapper = ({ children }: { children: ReactNode }) => (
  <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
    {children}
  </TamaguiProvider>
);
// The app picks the reduced motion itself, so Reanimated must never cut it again.
const control = { ...GD_SPRINGS.control, reduceMotion: ReduceMotion.Never };
const base = { min: 1500, max: 2500, fillFrom: 2500, onChange: () => undefined };
const springs = () => jest.mocked(withSpring).mock.calls.map(([to, cfg]) => [to, cfg]);
beforeEach(() => jest.clearAllMocks());

describe('the native slider motion (shared 9.35)', () => {
  it('a change from elsewhere glides the knob and the fill on the control spring', async () => {
    const { rerender } = await renderHook(
      ({ value }: { value: number }) => useGdSliderTouch({ ...base, value }),
      { initialProps: { value: 2000 }, wrapper },
    );
    jest.clearAllMocks();
    await rerender({ value: 2250 });
    // The knob's size spring settling at 1 is not part of the glide.
    expect(springs().filter(([to]) => to !== 1)).toEqual([
      [0.75, control],
      [0.75, control],
      [0.25, control],
    ]);
  });

  it('reduced motion: no glide and no grow', async () => {
    jest.mocked(useReducedMotion).mockReturnValue(true);
    const { rerender } = await renderHook(
      ({ value }: { value: number }) => useGdSliderTouch({ ...base, value }),
      { initialProps: { value: 2000 }, wrapper },
    );
    jest.clearAllMocks();
    await rerender({ value: 2250 });
    expect(springs()).toEqual([]);
  });
});
