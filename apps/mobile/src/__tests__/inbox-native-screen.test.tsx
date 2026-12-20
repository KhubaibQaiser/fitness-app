import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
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
const mockPush = jest.fn();
jest.mock('solito/navigation', () => ({
  ...jest.requireActual<object>('solito/navigation'),
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn() }),
  usePathname: () => '/notifications',
}));
const mockMark = jest.fn();
const mockRefetch = jest.fn(() => Promise.resolve());
const mockList: { items: Notification[] | undefined } = { items: undefined };
jest.mock('@gymos/app/api', () => ({
  ...jest.requireActual<object>('@gymos/app/api'),
  useNotifications: () => ({
    data: mockList.items === undefined ? undefined : { items: mockList.items },
    isError: false,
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
          <InboxNativeScreen visit={visit} />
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
    mockList.items = [notice({})];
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
});
