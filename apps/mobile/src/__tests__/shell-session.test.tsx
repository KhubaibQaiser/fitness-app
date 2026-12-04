import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { useLogout } from '@gymos/app/features/auth/use-logout';
import { useAfterSessionChange as useNativeAfterSessionChange } from '@gymos/app/features/shell/use-after-session-change';
import { useBell } from '@gymos/app/features/shell/use-bell';
import type * as WebAfterSessionChange from '../../../../packages/app/src/features/shell/use-after-session-change';

/**
 * F6 fix round 1: what happens on this device around a session change. Web moves to the new session's
 * page and native leaves it to the root guard (device bug D); the inbox baseline and recent clients are
 * kept per account, and sign-out clears that account's (B4).
 */

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const mockReplace = jest.fn();
jest.mock('solito/navigation', () => ({
  useRouter: () => ({ replace: mockReplace, push: jest.fn(), back: jest.fn() }),
}));

const mockValues = new Map<string, string>();
jest.mock('@gymos/platform', () => ({
  storage: {
    getItem: (key: string) => mockValues.get(key) ?? null,
    setItem: (key: string, value: string) => {
      mockValues.set(key, value);
    },
    removeItem: (key: string) => {
      mockValues.delete(key);
    },
  },
}));

const mockLogout = jest.fn(() => Promise.resolve());
jest.mock('@gymos/contracts', () => ({
  api: { logout: () => mockLogout(), logoutAll: () => mockLogout() },
  getApiClientConfig: () => ({ baseUrl: 'https://api.test' }),
}));

let mockUserId = 'coach-a';
let mockUnread = 3;
jest.mock('@gymos/app/api', () => ({
  useMe: () => ({ data: { userId: mockUserId } }),
  usePulse: () => ({ isError: false, data: { pulse: { unreadCount: mockUnread } } }),
}));

const seenKey = (userId: string) => `gymos.inbox.seenUnread:https://api.test:${userId}`;
const recentKey = (userId: string) => `gymos.palette.recentClients:https://api.test:${userId}`;

beforeEach(() => {
  mockValues.clear();
  mockReplace.mockClear();
  mockUserId = 'coach-a';
  mockUnread = 3;
});

describe('after a session change (bug D)', () => {
  it('replaces the page on web', async () => {
    const web = jest.requireActual<typeof WebAfterSessionChange>(
      '../../../../packages/app/src/features/shell/use-after-session-change.ts',
    );
    const { result } = await renderHook(() => web.useAfterSessionChange());
    result.current('/signed-out');
    expect(mockReplace).toHaveBeenCalledWith('/signed-out');
  });

  it('leaves native to the root guard, so nothing navigates to an unmounted group', async () => {
    const { result } = await renderHook(() => useNativeAfterSessionChange());
    result.current('/');
    expect(mockReplace).not.toHaveBeenCalled();
  });
});

describe('the bell keeps its baseline per account (B4)', () => {
  it("doesn't let one account's inbox visit clear another account's bell", async () => {
    await renderHook(() => useBell('/notifications'));
    expect(mockValues.get(seenKey('coach-a'))).toBe('3');

    mockUserId = 'coach-b';
    const other = await renderHook(() => useBell('/'));
    expect(other.result.current).toEqual({ badge: '3', label: 'Inbox, 3 unread' });

    mockUserId = 'coach-a';
    const back = await renderHook(() => useBell('/'));
    expect(back.result.current).toEqual({ badge: null, label: 'Inbox' });
  });
});

describe('sign-out (B4)', () => {
  it("clears the signed-out account's recent clients and baseline, and only theirs", async () => {
    mockValues.set(seenKey('coach-a'), '2');
    mockValues.set(recentKey('coach-a'), '[]');
    mockValues.set(seenKey('coach-b'), '5');
    // No garbage-collection timer: the default 5-minute one kept Jest alive after the last test.
    const queryClient = new QueryClient({
      defaultOptions: { queries: { gcTime: Infinity }, mutations: { gcTime: Infinity } },
    });
    queryClient.setQueryData(['me'], { userId: 'coach-a' });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
    const { result } = await renderHook(() => useLogout(), { wrapper });
    await act(() => result.current.logout());

    expect(mockLogout).toHaveBeenCalled();
    expect(mockValues.has(seenKey('coach-a'))).toBe(false);
    expect(mockValues.has(recentKey('coach-a'))).toBe(false);
    expect(mockValues.get(seenKey('coach-b'))).toBe('5');
  });
});
