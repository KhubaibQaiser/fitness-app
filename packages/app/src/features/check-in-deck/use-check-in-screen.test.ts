import { beforeEach, describe, expect, it, vi } from 'vitest';
import { commit, render, resetRuntime } from '../../glass-deck/fake-react-test-runtime';

vi.mock('react', async () => ({
  ...(await import('../../glass-deck/fake-react-test-runtime')).fakeReact,
  useSyncExternalStore: (_subscribe: unknown, read: () => unknown) => read(),
}));
vi.mock('react-native', () => ({ useWindowDimensions: () => ({ width: 390 }) }));
vi.mock('solito/navigation', () => ({ useSearchParams: () => undefined }));
vi.mock('@tanstack/react-query', () => ({
  onlineManager: { subscribe: () => vi.fn(), isOnline: () => true },
  useQueryClient: () => ({}),
  useIsMutating: () => 0,
}));
vi.mock('@gymos/platform', () => ({ useSafeAreaInsets: () => ({ bottom: 0 }) }));
vi.mock('@gymos/ui', () => ({
  todayCalendarDate: () => '2026-12-25',
  useReducedMotion: () => true,
}));
vi.mock('../../api', () => {
  const query = () => ({ data: undefined, isPending: false, refetch: vi.fn() });
  const mutation = () => ({ mutate: vi.fn(), isPending: false });
  return {
    clientCheckInsQueryOptions: () => ({}),
    qk: {},
    useApplyAdjustment: mutation,
    useCheckIn: query,
    useClientCheckIns: query,
    useClientDetail: query,
    useCompleteCheckIn: mutation,
    useDueCheckIns: query,
    useMe: query,
    usePublicConfig: query,
    useUpdateCheckIn: mutation,
    useVitals: query,
  };
});
vi.mock('../../components/use-in-browser', () => ({ useInBrowser: () => true }));
vi.mock('../../glass-deck/gd-dock/gd-dock-hold', () => ({
  releaseGdDockHold: vi.fn(),
  setGdDockHold: vi.fn(),
}));
vi.mock('../../glass-deck/gd-page-note-box', () => ({ gdPageNoteBox: () => ({}) }));
vi.mock('../../glass-deck/use-gd-sidebar-compact', () => ({ useGdContentStart: () => 0 }));
vi.mock('../check-in/use-check-in-done', () => ({ useCheckInDone: () => ({}) }));
vi.mock('../check-in/use-check-in-target', () => ({
  useCheckInTarget: () => ({ ready: true, due: null, items: [] }),
}));
vi.mock('../shell/use-app-router', () => ({ useAppRouter: () => ({}) }));
vi.mock('../shell/say-failed-save', () => ({ useSayFailedSave: () => vi.fn() }));
vi.mock('../shell/use-web-pathname', () => ({ useWebPathname: () => '/clients/c1/check-in' }));

const { useCheckInScreen } = await import('./use-check-in-screen');

const screen = () => {
  const model = render(() => useCheckInScreen({ clientId: 'c1', checkInId: null }));
  commit();
  return model;
};

beforeEach(() => {
  resetRuntime();
  vi.stubGlobal('window', { addEventListener: vi.fn(), removeEventListener: vi.fn() });
});

describe('the hidden alert', () => {
  it('drops the old error once a save passes the check', () => {
    screen().form.edit('weight', '82.55');
    screen().form.edit('adherence', 4);
    screen().save();
    expect(screen().alert).toContain('one decimal');

    screen().form.edit('weight', '82.5');
    screen().save();

    expect(screen().alert).toBe('');
    expect(screen().isConfirming).toBe(true);
  });
});
