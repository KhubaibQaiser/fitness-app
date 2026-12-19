import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactElement, ReactNode } from 'react';
import { PortalProvider } from 'tamagui';
import { useUnsavedEdits } from '@gymos/app/features/shell/unsaved-edits';
import { tamaguiConfig, TamaguiProvider } from '@gymos/ui';
import ClientsStack from '../../app/(coach)/(clients)/_layout';

/**
 * Ruling O169 on native: a task screen's header Close returns to Today when the screen's route carries
 * exactly `from=today`: back, then the constant `/`, the exit the check-in's Done and Cancel take
 * (O162). Every other `from` closes as before, and no value from the link is ever a destination.
 *
 * The button is taken from the Clients layout's own `headerLeft` for the check-in route, as the stack
 * header calls it. The route the header gives it is mocked here (Solito's use-route), so this can't
 * show that the header's route context reaches the button on a device.
 */

const mockBack = jest.fn();
const mockReplace = jest.fn();
const mockPush = jest.fn();
const mockRouter = { back: mockBack, replace: mockReplace, push: mockPush };
let mockCanGoBack = true;
type Route = { name: string; params?: Record<string, unknown> };
let mockRoute: Route | undefined;

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('solito/navigation', () => ({
  ...jest.requireActual<object>('solito/navigation'),
  useRouter: () => mockRouter,
}));
jest.mock('solito/build/router/use-navigation', () => ({
  useNavigation: () => ({ canGoBack: () => mockCanGoBack }),
}));
jest.mock('solito/build/params/use-route', () => ({ useRoute: () => mockRoute }));
jest.mock('@gymos/app/api', () => ({
  useMe: () => ({ data: { userId: 'coach-a' } }),
  useClientDetail: () => ({ data: undefined, isError: false, refetch: jest.fn() }),
}));

type TaskOptions = (args: { route: Route }) => { headerLeft: () => ReactElement };
const mockScreens: { name: string; options?: unknown }[] = [];
jest.mock('expo-router', () => {
  const Stack = (props: { children: ReactNode }) => props.children;
  Stack.Screen = (props: { name: string; options?: unknown }) => {
    mockScreens.push(props);
    return null;
  };
  return { Stack };
});

// The stack's tab sky (O421), clear theme and canvas panel (O409) are not under test here.
jest.mock('../coach-shell/tab-sky', () => ({
  TabSky: ({ children }: { children: ReactNode }) => children,
}));
jest.mock('../coach-shell/clear-stack-theme', () => ({
  ClearStackTheme: ({ children }: { children: ReactNode }) => children,
}));
jest.mock('../coach-shell/panel-screen-layout', () => ({
  PanelScreenLayout: ({ children }: { children: ReactNode }) => children,
}));

const CHECK_IN = 'clients/[clientId]/check-in';

const Dirty = () => {
  useUnsavedEdits(true);
  return null;
};

/** Draws the check-in's header Close as the stack does: the layout's `headerLeft` for that route. */
const renderClose = async (from: unknown, dirty = false) => {
  mockRoute = { name: CHECK_IN, params: { clientId: 'c1', from } };
  mockScreens.length = 0;
  await render(<ClientsStack />);
  const options = mockScreens.find((s) => s.name === CHECK_IN)?.options;
  if (typeof options !== 'function') throw new Error('the check-in screen has no options function');
  await render(
    <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
      <PortalProvider shouldAddRootHost>
        {dirty ? <Dirty /> : null}
        {(options as TaskOptions)({ route: mockRoute }).headerLeft()}
      </PortalProvider>
    </TamaguiProvider>,
  );
};

// The task's Close comes first; the open dialog adds its own.
const taskClose = () => {
  const [close] = screen.getAllByLabelText('Close');
  if (close === undefined) throw new Error('no Close button');
  return close;
};

const expectBackThenToday = () => {
  expect(mockBack).toHaveBeenCalledTimes(1);
  expect(mockPush.mock.calls).toEqual([['/']]);
  // Back first: with no back call recorded, Infinity fails the comparison.
  expect(mockPush.mock.invocationCallOrder[0]).toBeGreaterThan(
    mockBack.mock.invocationCallOrder[0] ?? Infinity,
  );
  expect(mockReplace).not.toHaveBeenCalled();
};

beforeEach(() => {
  jest.clearAllMocks();
  mockCanGoBack = true;
});

describe("a task screen's Close, started from Today (O169)", () => {
  it('from=today, no unsaved edits: goes back, then to Today', async () => {
    await renderClose('today');

    await fireEvent.press(taskClose());

    expectBackThenToday();
  });

  it('from=today, unsaved edits: asks; Keep editing stays; Discard goes back, then to Today', async () => {
    await renderClose('today', true);

    await fireEvent.press(taskClose());
    expect(screen.getByText('Discard your changes?')).toBeTruthy();
    await fireEvent.press(screen.getByText('Keep editing'));
    expect(mockBack).not.toHaveBeenCalled();
    expect(mockPush).not.toHaveBeenCalled();
    expect(mockReplace).not.toHaveBeenCalled();

    await fireEvent.press(taskClose());
    await fireEvent.press(screen.getByText('Discard'));

    expectBackThenToday();
  });

  it('from=today and no history: the fallback to the client page runs, then the move to Today', async () => {
    mockCanGoBack = false;
    await renderClose('today');

    await fireEvent.press(taskClose());

    expect(mockReplace.mock.calls).toEqual([['/clients/c1']]);
    expect(mockPush.mock.calls).toEqual([['/']]);
    expect(mockPush.mock.invocationCallOrder[0]).toBeGreaterThan(
      mockReplace.mock.invocationCallOrder[0] ?? Infinity,
    );
    expect(mockBack).not.toHaveBeenCalled();
  });
});

describe("a task screen's Close with any other origin closes as on main", () => {
  it.each([
    ['no from', undefined],
    ['from=clients', 'clients'],
    ['from=TODAY', 'TODAY'],
    ['from=//evil.example', '//evil.example'],
    ['a repeated from', ['today', 'clients']],
  ])('%s: back with history, else the client page; nothing else', async (_name, from) => {
    await renderClose(from);

    await fireEvent.press(taskClose());
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(mockReplace).not.toHaveBeenCalled();

    mockCanGoBack = false;
    await fireEvent.press(taskClose());
    expect(mockBack).toHaveBeenCalledTimes(1);
    // The only destination is the route's own parent: never Today, never a value from the link.
    expect(mockReplace.mock.calls).toEqual([['/clients/c1']]);
    expect(mockPush).not.toHaveBeenCalled();
  });
});
