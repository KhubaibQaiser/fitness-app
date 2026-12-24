import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { useLogout } from '@gymos/app/features/auth/use-logout';
import { useAfterSessionChange as useNativeAfterSessionChange } from '@gymos/app/features/shell/use-after-session-change';
import type * as WebAfterSessionChange from '../../../../packages/app/src/features/shell/use-after-session-change';

/**
 * F6 fix round 1: what happens on this device around a session change. Web moves to the new session's
 * page and native leaves it to the root guard (device bug D); the recent clients are
 * kept per account, and the end of a session clears them all (B4).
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
    keys: () => [...mockValues.keys()],
  },
}));

const mockLogout = jest.fn(() => Promise.resolve());
jest.mock('@gymos/contracts', () => ({
  api: { logout: () => mockLogout(), logoutAll: () => mockLogout() },
  getApiClientConfig: () => ({ baseUrl: 'https://api.test' }),
}));

let mockUserId = 'coach-a';
jest.mock('@gymos/app/api', () => ({
  useMe: () => ({ data: { userId: mockUserId } }),
}));

const recentKey = (userId: string) => `gymos.palette.recentClients:https://api.test:${userId}`;

beforeEach(() => {
  mockValues.clear();
  mockReplace.mockClear();
  mockUserId = 'coach-a';
});

describe('after a session change (bug D)', () => {
  it('replaces the page in the app after a sign-in on web', async () => {
    const web = jest.requireActual<typeof WebAfterSessionChange>(
      '../../../../packages/app/src/features/shell/use-after-session-change.ts',
    );
    const { result } = await renderHook(() => web.useAfterSessionChange());
    result.current('/');
    expect(mockReplace).toHaveBeenCalledWith('/');
  });

  it('leaves native to the root guard, so nothing navigates to an unmounted group', async () => {
    const { result } = await renderHook(() => useNativeAfterSessionChange());
    result.current('/');
    expect(mockReplace).not.toHaveBeenCalled();
  });
});

describe('sign-out (B4)', () => {
  it("clears every account's recent clients on this device", async () => {
    mockValues.set(recentKey('coach-a'), '[]');
    mockValues.set(recentKey('coach-b'), '[]');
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
    expect(mockValues.has(recentKey('coach-a'))).toBe(false);
    expect(mockValues.has(recentKey('coach-b'))).toBe(false);
  });
});
