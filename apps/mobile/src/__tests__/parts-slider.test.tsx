import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState, type ReactNode } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { GdSlider } from '@gymos/app/glass-deck/gd-slider/gd-slider.native';
import { GLASS_DECK_COLORS, tamaguiConfig, TamaguiProvider } from '@gymos/ui';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const c = GLASS_DECK_COLORS.light;
const HIDDEN = { includeHiddenElements: true } as const;
const wrap = (node: ReactNode) => (
  <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
    <GestureHandlerRootView>{node}</GestureHandlerRootView>
  </TamaguiProvider>
);
// A calorie target as Tools draws it: 1,500 to 2,500, TDEE 2,500, arrow step 10.
const Target = ({
  waiting = false,
  floor = 1600,
}: {
  waiting?: boolean;
  floor?: number | null;
}) => {
  const [kcal, setKcal] = useState(2000);
  return (
    <GdSlider
      name="Calorie target"
      min={1500}
      max={2500}
      value={kcal}
      onChange={setKcal}
      valueText={`${kcal} kcal a day`}
      ticks={[1750, 2000, 2250]}
      floor={floor}
      fillFrom={2500}
      keySteps={{ arrow: 10, page: 100 }}
      waiting={waiting}
    />
  );
};
const slider = () => screen.getByRole('adjustable', { name: 'Calorie target' });
// 330 wide: the rail runs 302 between the knob's two half widths.
const layout = () =>
  fireEvent(screen.getByTestId('gd-slider'), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: 330, height: 44 } },
  });
const step = (actionName: 'increment' | 'decrement') =>
  fireEvent(slider(), 'accessibilityAction', { nativeEvent: { actionName } });

describe('GdSlider on native (shared 9.35)', () => {
  it('is one adjustable control named by the screen, with its value in words', async () => {
    await render(wrap(<Target />));
    expect(slider().props.accessibilityValue).toEqual({
      min: 1500,
      max: 2500,
      now: 2000,
      text: '2000 kcal a day',
    });
    expect(slider()).toHaveStyle({ height: 44 });
  });

  it("steps by the screen's arrow step on VoiceOver's increment and decrement, kept in range", async () => {
    await render(wrap(<Target />));
    await step('increment');
    expect(slider().props.accessibilityValue).toMatchObject({ now: 2010 });
    await step('decrement');
    await step('decrement');
    expect(slider().props.accessibilityValue).toMatchObject({ now: 1990 });
  });

  it('places the stops above the rail and the floor below it, along the rail', async () => {
    await render(wrap(<Target />));
    await layout();
    const ticks = screen.getAllByTestId('gd-slider-tick', HIDDEN);
    expect(ticks).toHaveLength(3);
    [0.25, 0.5, 0.75].forEach((at, i) =>
      expect(ticks[i]).toHaveStyle({
        width: 2,
        height: 6,
        marginStart: -1,
        top: 10,
        start: at * 302,
        backgroundColor: c.ink2,
      }),
    );
    expect(screen.getByTestId('gd-slider-floor', HIDDEN)).toHaveStyle({
      top: 28,
      start: 0.1 * 302,
      backgroundColor: c.flag,
    });
  });

  it('draws no floor tick when the floor is outside the range', async () => {
    await render(wrap(<Target floor={1400} />));
    expect(screen.queryByTestId('gd-slider-floor', HIDDEN)).toBeNull();
  });

  it('puts the knob at the value and fills from the start value to it', async () => {
    await render(wrap(<Target />));
    await layout();
    expect(screen.getByTestId('gd-slider-knob', HIDDEN)).toHaveStyle({
      start: 0.5 * 302,
      width: 28,
      height: 28,
      top: 8,
      backgroundColor: c.lens,
    });
    expect(screen.getByTestId('gd-slider-fill', HIDDEN)).toHaveStyle({
      start: 0.5 * 302,
      width: 0.5 * 302,
      backgroundColor: c.lens,
    });
  });

  it('while waiting: disabled, no steps', async () => {
    await render(wrap(<Target waiting />));
    expect(slider()).toBeDisabled();
    await step('increment');
    expect(slider().props.accessibilityValue).toMatchObject({ now: 2000 });
  });
});
