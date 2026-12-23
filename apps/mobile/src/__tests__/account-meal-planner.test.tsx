import { render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import type * as ReactNative from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ScreenPath } from '@gymos/app/features/shell/screen-path';
import { tamaguiConfig, TamaguiProvider } from '@gymos/ui';
import AccountStack from '../../app/(coach)/(account)/_layout';
import MealPlannerPage from '../../app/(coach)/(account)/settings/meal-planner';

/**
 * Native A2, plan Q11: Account's "Meal naming instructions" row pushes `/settings/meal-planner`, so the Account
 * stack has that route; the old editor stands on its own canvas panel above the dock (9.33 "On native", O409),
 * under the native header whose collapsed bar draws the system material (F3).
 */

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
type ScreenProps = { name: string; options?: { headerBlurEffect?: string; headerShown?: boolean } };
const mockScreens: ScreenProps[] = [];
jest.mock('expo-router', () => {
  const Stack = (props: { children: ReactNode }) => props.children;
  Stack.Screen = (props: ScreenProps) => {
    mockScreens.push(props);
    return null;
  };
  return {
    Stack,
    ThemeProvider: (props: { children: ReactNode }) => props.children,
    usePathname: () => '/settings/meal-planner',
    useTheme: () => ({ dark: false, colors: { background: '#fff', card: '#fff' } }),
  };
});
jest.mock('@gymos/app/features/settings/meal-instructions/meal-instructions', () => {
  const { Text } = jest.requireActual<typeof ReactNative>('react-native');
  return { MealInstructionsScreen: () => <Text>meal naming editor</Text> };
});

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

const tree = (children: ReactNode) => (
  <SafeAreaProvider initialMetrics={METRICS}>
    <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
      {children}
    </TamaguiProvider>
  </SafeAreaProvider>
);

describe('native /settings/meal-planner (A2)', () => {
  it('is a screen of the Account stack, with the system material on its collapsed bar', async () => {
    mockScreens.length = 0;
    await render(tree(<AccountStack />));
    expect(mockScreens.find((s) => s.name === 'settings/meal-planner')?.options).toMatchObject({
      headerBlurEffect: 'systemChromeMaterial',
    });
  });

  it('draws the old editor on a canvas panel ending 84 plus the bottom safe area above the bottom', async () => {
    await render(
      tree(
        <ScreenPath route={{ name: 'settings/meal-planner' }}>
          <MealPlannerPage />
        </ScreenPath>,
      ),
    );
    expect(screen.getByText('meal naming editor')).toBeTruthy();
    expect(screen.getByTestId('canvas-panel')).toHaveStyle({ top: 0, bottom: 84 + 34 });
  });
});
