import { render } from '@testing-library/react-native';
import { type ReactNode } from 'react';
import { tamaguiConfig, TamaguiProvider } from '@gymos/ui';
import CoachLayout from '../../app/(coach)/_layout';

/**
 * PR 8 (O210): Today is a Glass Deck screen that owns the viewport and draws its own dock, so the native tab
 * bar hides there. Every other coach screen keeps the bar as before, and task screens still hide it.
 */

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

type TabsProps = { hidden?: boolean; disableHiddenAnimation?: boolean };
const mockTabs = jest.fn((_props: TabsProps) => null);
jest.mock('expo-router/native-tabs', () => {
  const Part = () => null;
  const Trigger = Object.assign(() => null, { Icon: Part, Label: Part, VectorIcon: Part });
  const NativeTabs = Object.assign((props: TabsProps) => mockTabs(props), { Trigger });
  return { NativeTabs };
});
let mockPath = '/';
jest.mock('expo-router', () => ({ usePathname: () => mockPath }));
jest.mock('@gymos/app/features/shell/gate-guard', () => ({
  GateGuard: ({ children }: { children: ReactNode }) => children,
}));
jest.mock('../tab-symbols', () => ({ boldSymbols: {}, outlineSymbols: {} }));

const hiddenOn = async (path: string) => {
  mockPath = path;
  mockTabs.mockClear();
  await render(
    <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
      <CoachLayout />
    </TamaguiProvider>,
  );
  return mockTabs.mock.lastCall?.[0].hidden;
};

describe('the coach tab bar', () => {
  it('hides on Today, which draws its own dock', async () => {
    expect(await hiddenOn('/')).toBe(true);
  });

  it.each([
    '/clients',
    '/clients/c1',
    '/clients/c1/journey',
    '/clients/c1/meal-plan',
    '/clients/c1/history',
    '/notifications',
    '/tools',
    '/settings',
  ])('shows on %s', async (path) => {
    expect(await hiddenOn(path)).toBe(false);
  });

  it('hides and shows without the slide, so it never stands beside the dock (pass 7, iPhone 17 sim)', async () => {
    await hiddenOn('/');
    expect(mockTabs.mock.lastCall?.[0].disableHiddenAnimation).toBe(true);
  });
});
