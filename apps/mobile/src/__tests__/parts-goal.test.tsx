import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { GdGoal } from '@gymos/app/glass-deck/gd-goal/gd-goal.native';
import { buildPaceControlView } from '@gymos/app/lib/pace-control';
import { GLASS_DECK_COLORS, tamaguiConfig, TamaguiProvider } from '@gymos/ui';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const c = GLASS_DECK_COLORS.light;
const body = { sex: 'M', ageYears: 30, heightCm: 175, weightKg: 75, activity: 1.55 } as const;
const HINT = 'Enter weight, height and age to set a calorie target.';
const wrap = (node: ReactNode) => (
  <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
    <GestureHandlerRootView>{node}</GestureHandlerRootView>
  </TamaguiProvider>
);
const handlers = () => ({ onPreset: jest.fn(), onRate: jest.fn(), onTarget: jest.fn() });
const goal = (pace: ReturnType<typeof buildPaceControlView> | null, h = handlers()) => (
  <GdGoal
    pace={pace}
    preset="LOSE"
    tdeeKcal={pace === null ? null : pace.max}
    weightUnit="kg"
    emptyHint={HINT}
    desktop={false}
    {...h}
  />
);

describe('GdGoal on native (shared 9.42)', () => {
  it('draws the goal, "Pace", the pace, the value line, the slider, its ends and the helper', async () => {
    const pace = buildPaceControlView({ ...body, preset: 'LOSE', rate: 'STANDARD' });
    await render(wrap(goal(pace)));
    expect(screen.getByRole('heading')).toHaveTextContent('Goal');
    expect(screen.getByText('Lose fat')).toBeTruthy();
    expect(screen.getByText('Pace')).toHaveStyle({ marginTop: 14, marginBottom: 6, color: c.ink2 });
    expect(screen.getByText('Standard')).toBeTruthy();
    expect(screen.getByText(/kcal a day$/)).toHaveStyle({
      fontSize: 14,
      lineHeight: 20,
      color: c.ink,
    });
    expect(screen.getByRole('adjustable', { name: 'Calorie target' })).toBeTruthy();
    expect(screen.getByText(/· TDEE$/)).toBeTruthy();
    expect(screen.getByText('Suggested for this goal.')).toHaveStyle({
      fontSize: 12,
      color: c.ink2,
    });
  });

  it('turns the helper into the warning in `flag` below the floor', async () => {
    const pace = buildPaceControlView({
      ...body,
      preset: 'LOSE',
      rate: 'STANDARD',
      targetKcal: 900,
    });
    await render(wrap(goal(pace)));
    expect(screen.getByText(pace.helper)).toHaveStyle({
      fontSize: 14,
      lineHeight: 20,
      color: c.flag,
    });
  });

  it('waits with no body details: the hint, no value line, the slider disabled', async () => {
    await render(wrap(goal(null)));
    expect(screen.getByText(HINT)).toBeTruthy();
    expect(screen.queryByText(/kcal a day$/)).toBeNull();
    expect(screen.getByRole('adjustable', { name: 'Calorie target' })).toBeDisabled();
  });

  it('a choice reaches the screen typed', async () => {
    const h = handlers();
    const pace = buildPaceControlView({ ...body, preset: 'LOSE', rate: 'STANDARD' });
    await render(wrap(goal(pace, h)));
    await fireEvent.press(screen.getByText('Gain'));
    await fireEvent.press(screen.getByText('Gentle'));
    expect(h.onPreset).toHaveBeenCalledWith('GAIN');
    expect(h.onRate).toHaveBeenCalledWith('CONSERVATIVE');
  });

  it('a VoiceOver step sets the target with its nearest pace', async () => {
    const h = handlers();
    const pace = buildPaceControlView({ ...body, preset: 'LOSE', rate: 'STANDARD' });
    await render(wrap(goal(pace, h)));
    await fireEvent(screen.getByRole('adjustable'), 'accessibilityAction', {
      nativeEvent: { actionName: 'increment' },
    });
    expect(h.onTarget).toHaveBeenCalledWith(pace.value + 10, expect.any(String));
  });
});
