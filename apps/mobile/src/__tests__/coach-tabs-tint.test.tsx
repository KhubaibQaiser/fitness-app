import { render } from '@testing-library/react-native';
import { type ReactNode } from 'react';
import { Platform } from 'react-native';
import { getVariableValue } from 'tamagui';
import { tamaguiConfig, TamaguiProvider } from '@gymos/ui';
import CoachLayout from '../../app/(coach)/_layout';

/**
 * The native tab bar's selected tint (O125, Today's mock): on iOS the selected label and icon are the
 * `fgPrimary` token, not the system blue. Android keeps Material's own colours, because the same prop
 * would also recolour the icon inside its pill.
 */

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const mockTabs = jest.fn((_props: { tintColor?: unknown }) => null);
jest.mock('expo-router/native-tabs', () => {
  const Part = () => null;
  const Trigger = Object.assign(() => null, { Icon: Part, Label: Part, VectorIcon: Part });
  const NativeTabs = Object.assign((props: { tintColor?: unknown }) => mockTabs(props), {
    Trigger,
  });
  return { NativeTabs };
});
jest.mock('expo-router', () => ({ usePathname: () => '/' }));
jest.mock('@gymos/app/features/shell/gate-guard', () => ({
  GateGuard: ({ children }: { children: ReactNode }) => children,
}));
jest.mock('../tab-symbols', () => ({ boldSymbols: {}, outlineSymbols: {} }));

const tintIn = async (mode: 'light' | 'dark') => {
  mockTabs.mockClear();
  await render(
    <TamaguiProvider config={tamaguiConfig} defaultTheme={mode}>
      <CoachLayout />
    </TamaguiProvider>,
  );
  return mockTabs.mock.lastCall?.[0].tintColor;
};
const token = (mode: 'light' | 'dark') =>
  getVariableValue(tamaguiConfig.themes[mode].fgPrimary) as unknown;

afterEach(() => {
  jest.restoreAllMocks();
});

describe('the coach tab bar tint', () => {
  it('differs between Light and Dark', () => {
    expect(typeof token('light')).toBe('string');
    expect(token('light')).not.toBe(token('dark'));
  });

  it.each(['light', 'dark'] as const)('is fgPrimary on iOS in %s', async (mode) => {
    expect(await tintIn(mode)).toBe(token(mode));
  });

  it('is left to the system on Android', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');

    expect(await tintIn('light')).toBeUndefined();
    expect(mockTabs).toHaveBeenCalled();
  });
});
