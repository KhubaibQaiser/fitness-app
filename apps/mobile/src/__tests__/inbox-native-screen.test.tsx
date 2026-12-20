import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Children, isValidElement, type ReactNode } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import type * as Reanimated from 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import type * as Motion from '@gymos/app/features/inbox/inbox-native-motion.native';
import { InboxNativeScreen } from '@gymos/app/features/inbox/inbox-native-screen.native';
import type { Notification } from '@gymos/contracts';
import { ThemeModeProvider } from '@gymos/platform';
import { tamaguiConfig, TamaguiProvider } from '@gymos/ui';

/**
 * Native Inbox (S12, I2): the phone screen draws the title, the filter plate with its counts and "Mark all read",
 * the tray's rows from `GET /v1/notifications`, and the notes; a row opens its link and a mark button marks one
 * notice; the list is asked for again when the tab comes back (O460).
 */

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
const mockConfig = jest.fn((props: { children?: ReactNode; skipExiting?: boolean }) => props);
jest.mock('react-native-reanimated', () => {
  const actual = jest.requireActual<typeof Reanimated>('react-native-reanimated');
  return {
    ...actual,
    // The real component renders; the spy only reads what it is given.
    LayoutAnimationConfig: (props: { children: ReactNode; skipExiting?: boolean }) => {
      mockConfig(props);
      return <actual.LayoutAnimationConfig {...props} />;
    },
  };
});
const mockEnter = jest.fn();
jest.mock('@gymos/app/features/inbox/inbox-native-motion.native', () => {
  const actual = jest.requireActual<typeof Motion>(
    '@gymos/app/features/inbox/inbox-native-motion.native',
  );
  return {
    ...actual,
    inboxEnter: (index: number) => {
      mockEnter(index);
      return actual.inboxEnter(index);
    },
  };
});
const mockPush = jest.fn();
jest.mock('solito/navigation', () => ({
  ...jest.requireActual<object>('solito/navigation'),
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn() }),
  usePathname: () => '/notifications',
}));
const mockMark = jest.fn();
const mockRefetch = jest.fn(() => Promise.resolve());
const mockList: { items: Notification[] | undefined; isError: boolean } = {
  items: undefined,
  isError: false,
};
jest.mock('@gymos/app/api', () => ({
  ...jest.requireActual<object>('@gymos/app/api'),
  useNotifications: () => ({
    data: mockList.items === undefined ? undefined : { items: mockList.items },
    isError: mockList.isError,
    fetchStatus: 'idle',
    refetch: mockRefetch,
  }),
  usePulse: () => ({ isError: false, data: { pulse: { unreadCount: 1 } } }),
  useMarkNotices: () => ({ mutate: mockMark }),
}));

const now = new Date();
const notice = (over: Partial<Notification>): Notification => ({
  id: 'n1',
  type: 'RED_FLAG',
  priority: 'HIGH',
  payload: {},
  deepLink: '/clients/c1',
  readAt: null,
  createdAt: new Date(now.getTime() - 3_600_000).toISOString(),
  clientName: 'Ava Brooks',
  overdueDays: null,
  ...over,
});

const frame = (visit: number) => (
  <QueryClientProvider client={new QueryClient()}>
    <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 390, height: 844 },
          insets: { top: 47, left: 0, right: 0, bottom: 34 },
        }}
      >
        <ThemeModeProvider>
          <GestureHandlerRootView>
            <InboxNativeScreen visit={visit} />
          </GestureHandlerRootView>
        </ThemeModeProvider>
      </SafeAreaProvider>
    </TamaguiProvider>
  </QueryClientProvider>
);

describe('native Inbox', () => {
  beforeEach(() => {
    mockPush.mockClear();
    mockMark.mockClear();
    mockRefetch.mockClear();
    mockConfig.mockClear();
    mockEnter.mockClear();
    mockList.items = [notice({})];
    mockList.isError = false;
  });

  it('draws the title, the plate and the notice', async () => {
    await render(frame(1));
    expect(screen.getByText('Inbox')).toBeTruthy();
    expect(screen.getByText('Needs action')).toBeTruthy();
    expect(screen.getByText('Mark all read')).toBeTruthy();
    expect(screen.getByText('Ava Brooks')).toBeTruthy();
    expect(screen.getByText('Red flag raised at check-in')).toBeTruthy();
  });

  it('opens a notice by its link and marks it read', async () => {
    await render(frame(1));
    await fireEvent.press(screen.getByLabelText(/^Ava Brooks\. Red flag raised/));
    expect(mockPush).toHaveBeenCalledWith('/clients/c1');
    expect(mockMark).toHaveBeenCalledWith({ id: 'n1' });
  });

  it('marks one notice from its mark button', async () => {
    await render(frame(1));
    await fireEvent.press(screen.getByLabelText(/^Mark as read: Ava Brooks/));
    expect(mockMark).toHaveBeenCalledWith({ id: 'n1' });
  });

  it('says the Inbox is clear when there is nothing', async () => {
    mockList.items = [];
    await render(frame(1));
    expect(screen.getByText('Inbox clear')).toBeTruthy();
  });

  it('asks for the list again when the tab comes back, not on its first focus', async () => {
    const view = await render(frame(1));
    expect(mockRefetch).not.toHaveBeenCalled();
    await view.rerender(frame(2));
    expect(mockRefetch).toHaveBeenCalledTimes(1);
  });

  it('waits with the plate and breathing rows, and no notice, while the list loads (state 1)', async () => {
    mockList.items = undefined;
    await render(frame(1));
    expect(screen.getByText('Needs action')).toBeTruthy();
    expect(screen.queryByText('Ava Brooks')).toBeNull();
    expect(screen.queryByText('Inbox clear')).toBeNull();
    expect(screen.getByTestId('inbox-plate')).toHaveProp('aria-busy', true);
  });

  it('says the list did not load, with a retry, and draws no plate (O430)', async () => {
    mockList.items = undefined;
    mockList.isError = true;
    await render(frame(1));
    expect(screen.queryByTestId('inbox-plate')).toBeNull();
    await fireEvent.press(screen.getByText('Try again'));
    expect(mockRefetch).toHaveBeenCalledTimes(1);
  });

  it('says nothing needs action when every notice is read, with a way to show all', async () => {
    mockList.items = [notice({ readAt: new Date(now.getTime() - 60_000).toISOString() })];
    await render(frame(1));
    expect(screen.getByText('Nothing needs action')).toBeTruthy();
    expect(await screen.findByText('Show all 1')).toBeTruthy();
  });

  it('counts the group label in the entrance stagger: label first, then each row (7.1, B3)', async () => {
    mockList.items = [notice({ id: 'a' }), notice({ id: 'b' })];
    await render(frame(1));
    const positions = new Set(mockEnter.mock.calls.map(([index]) => index as number));
    expect([...positions].sort()).toEqual([0, 1, 2]);
  });

  it('an entrance replaces the old rows without their exit: skipExiting on a config per entrance (B2)', async () => {
    await render(frame(1));
    expect(mockConfig).toHaveBeenCalled();
    expect(mockConfig.mock.calls.at(-1)?.[0]).toMatchObject({ skipExiting: true });
    // One host child: with several, Reanimated wraps each in a `skipExiting` config of its own, and a
    // single row leaving in a re-flow would lose its exit (B6).
    const host = Children.only(mockConfig.mock.calls.at(-1)?.[0].children);
    // The config reads this view's tag, so it must not be flattened away (https://reactnative.dev/docs/view#collapsable).
    expect(isValidElement<{ collapsable?: boolean }>(host) && host.props.collapsable).toBe(false);
  });
});
