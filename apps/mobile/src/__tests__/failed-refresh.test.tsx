import { render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { CheckInDetailScreen } from '@gymos/app/features/check-in/detail';
import { ClientDetailScreen } from '@gymos/app/features/client-detail';
import { DietaryScreen } from '@gymos/app/features/dietary';
import { NotificationsScreen } from '@gymos/app/features/notifications';
import { RosterScreen } from '@gymos/app/features/roster';
import { ApiError } from '@gymos/contracts';
import { tamaguiConfig, TamaguiProvider } from '@gymos/ui';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('../../../../packages/app/src/features/charts', () => ({
  MacroDonut: () => null,
  ProgressRing: () => null,
}));
jest.mock('@gymos/app/lib/link', () => ({
  Link: ({ children }: { children: ReactElement }) => children,
}));
jest.mock('solito/navigation', () => ({
  useRouter: () => ({ replace: jest.fn(), push: jest.fn(), back: jest.fn() }),
  usePathname: () => '/clients/c1',
}));
jest.mock('@gymos/app/lib/use-back-navigation', () => ({ useBackOr: () => jest.fn() }));
jest.mock('@gymos/app/features/shell/use-app-chrome', () => ({
  useAppChrome: () => ({ allowMobileTabBar: true }),
}));

let mockRead: Record<string, unknown> = {};
jest.mock('@gymos/app/api', () => {
  const list = () => ({ ...mockRead, data: { items: [] } });
  const save = () => ({ isPending: false, isError: false, mutate: jest.fn() });
  return {
    useApplyAdjustment: save,
    useCheckIn: () => ({
      ...mockRead,
      data: {
        id: 'k1',
        status: 'COMPLETED',
        scheduledFor: '2026-12-21',
        weightKg: 84.2,
        adherenceRating: 4,
        coachNotes: null,
        engineOutput: { type: 'HOLD', confidence: 0.9, reasons: ['On pace'] },
      },
    }),
    useClientCheckIns: list,
    useClientDetail: () => ({
      ...mockRead,
      data: {
        client: { id: 'c1', name: 'Sara Ahmed', intake: null, medicalFlags: null },
        goal: null,
        latestWeightKg: null,
        goalProgressPct: null,
        dietaryProfile: null,
        plans: [],
        recentCheckIns: [],
      },
    }),
    useClients: list,
    useDownloadCredentialsPdf: save,
    useMarkAllRead: save,
    useNotifications: list,
    usePutDietary: save,
    useUpdateCheckIn: save,
    useVitals: list,
  };
});

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};
const draw = (status: number, element: ReactElement) => {
  mockRead = {
    isPending: false,
    isError: true,
    dataUpdatedAt: 1,
    error: new ApiError(status, 'X', 'x'),
    refetch: jest.fn(),
  };
  return render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
        {element}
      </TamaguiProvider>
    </SafeAreaProvider>,
  );
};

describe.each([
  ['a check-in', <CheckInDetailScreen clientId="c1" checkInId="k1" />, 'this check-in'],
  ['a client', <ClientDetailScreen clientId="c1" tab="history" />, 'this client'],
  ['the dietary profile', <DietaryScreen clientId="c1" />, 'dietary profile'],
  ['the alerts', <NotificationsScreen />, 'alerts'],
  ['the clients', <RosterScreen />, 'clients'],
])('%s that was loaded', (_name, element, what) => {
  it('stays when a refresh breaks', async () => {
    await draw(500, element);
    expect(screen.toJSON()).not.toBeNull();
    expect(screen.queryByText(`Could not load ${what}.`)).toBeNull();
  });

  it('gives way to the error when a refresh is refused', async () => {
    await draw(403, element);
    expect(screen.getByText(`Could not load ${what}.`)).toBeTruthy();
  });
});
