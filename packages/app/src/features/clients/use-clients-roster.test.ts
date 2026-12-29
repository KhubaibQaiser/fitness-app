import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { RosterRow } from '@gymos/contracts';
import { render, resetRuntime } from '../../glass-deck/fake-react-test-runtime';

type Answer = {
  data?: { items: RosterRow[]; counts: Record<string, number> };
  isError?: boolean;
  isFetching?: boolean;
  isPlaceholderData?: boolean;
  fetchStatus?: 'fetching' | 'paused' | 'idle';
  refetch?: () => void;
};
const mocks = vi.hoisted(() => {
  const first: Answer = {};
  return {
    first,
    later: new Map<number, Answer>(),
    asked: [] as number[],
    invalidate: vi.fn(),
    rested: null as string | null,
    online: true,
  };
});

vi.mock('react', async () => ({
  ...(await import('../../glass-deck/fake-react-test-runtime')).fakeReact,
  useSyncExternalStore: (_subscribe: unknown, get: () => unknown) => get(),
}));
vi.mock('@gymos/platform', () => ({ useDebouncedValue: <T>(value: T) => mocks.rested ?? value }));
vi.mock('@tanstack/react-query', () => ({
  keepPreviousData: 'keep',
  onlineManager: { subscribe: () => () => undefined, isOnline: () => mocks.online },
  queryOptions: <T>(options: T) => options,
  useQuery: () => ({ isError: false, isPlaceholderData: false, ...mocks.first }),
  useQueries: ({ queries }: { queries: { queryKey: readonly unknown[] }[] }) => {
    mocks.asked = queries.map((query) => Number(query.queryKey[2]) / 50);
    return mocks.asked.map((page) => ({
      isError: false,
      isFetching: false,
      ...mocks.later.get(page),
    }));
  },
  useQueryClient: () => ({ invalidateQueries: mocks.invalidate }),
}));

const row = (id: string): RosterRow => ({
  id,
  name: `Demo client ${id}`,
  goalPreset: null,
  status: null,
  lastCheckInOn: null,
  lastAdherence: null,
  nextDueOn: null,
  weightKg: null,
  weightChangeKg: null,
  plan: null,
});
const rows = (from: number, count: number): RosterRow[] =>
  Array.from({ length: count }, (_, i) => row(`c${from + i}`));
const counts = (all: number) => ({ all, attention: 5, new: 1, onTrack: 6 });

beforeEach(() => {
  resetRuntime();
  mocks.first = {};
  mocks.later = new Map();
  mocks.asked = [];
  mocks.rested = null;
  mocks.online = true;
});

const roster = async (query: { q: string; show: 'all' | 'attention'; sort: 'status' | 'name' }) => {
  const { useClientsRoster } = await import('./use-clients-roster');
  return render(() => useClientsRoster(query, { start: 169, end: 191 }));
};

describe('useClientsRoster, scrolled past the first page (7.3)', () => {
  it('keeps every row on screen while a new search is on its way, and asks for no later page', async () => {
    mocks.first = { data: { items: rows(0, 50), counts: counts(300) } };
    mocks.later.set(3, { data: { items: rows(150, 50), counts: counts(300) } });
    const settled = await roster({ q: '', show: 'all', sort: 'status' });
    expect(mocks.asked).toEqual([3]);
    expect(settled.pages.get(3)?.[25]?.id).toBe('c175');

    // The new search: the first page still shows the last answer; page 3 of the new search has no answer.
    mocks.first = { ...mocks.first, isPlaceholderData: true };
    mocks.later = new Map();
    const stale = await roster({ q: 'am', show: 'all', sort: 'status' });
    expect(stale.stale).toBe(true);
    expect(mocks.asked).toEqual([]);
    expect(stale.pages.get(3)?.[25]?.id).toBe('c175');
    expect(stale.count).toBe(300);
  });

  it('asks for no place beyond the new count once the new answer lands', async () => {
    mocks.first = { data: { items: rows(0, 12), counts: counts(12) } };
    // The rested window is still the old list's for a moment.
    mocks.rested = '3';
    const landed = await roster({ q: 'am', show: 'all', sort: 'status' });
    expect(landed.stale).toBe(false);
    expect(mocks.asked).toEqual([]);
    expect(landed.pages.has(3)).toBe(false);
  });
});

describe('useClientsRoster, a later page that failed (section 6)', () => {
  it('names the failed page with its retry, and not while the retry is running', async () => {
    const refetch = vi.fn();
    mocks.first = { data: { items: rows(0, 50), counts: counts(300) } };
    mocks.later.set(3, { isError: true, refetch });
    const failed = await roster({ q: '', show: 'all', sort: 'status' });
    failed.failedPages.get(3)?.();
    expect(refetch).toHaveBeenCalledTimes(1);

    mocks.later.set(3, { isError: true, isFetching: true, refetch });
    expect((await roster({ q: '', show: 'all', sort: 'status' })).failedPages.has(3)).toBe(false);
  });
});

describe('useClientsRoster without a connection (O200)', () => {
  const ask = () => roster({ q: '', show: 'all', sort: 'status' });
  const loaded = { data: { items: rows(0, 12), counts: counts(12) } };

  it('is a failed load, not one that waits forever, when nothing was read before', async () => {
    mocks.online = false;
    mocks.first = { fetchStatus: 'paused' };
    expect(await ask()).toMatchObject({ loading: false, failed: true, offline: false });
  });

  it('loads as before while the first read is running', async () => {
    mocks.first = { fetchStatus: 'fetching' };
    expect(await ask()).toMatchObject({ loading: true, failed: false, offline: false });
  });

  it.each(['idle', 'paused'] as const)(
    'keeps the rows and says so when the connection is lost (the read is %s)',
    async (fetchStatus) => {
      mocks.online = false;
      mocks.first = { ...loaded, fetchStatus };
      expect(await ask()).toMatchObject({ failed: false, offline: true, count: 12 });
    },
  );

  it('says nothing about the connection when a refused read waits for the tab to be in front', async () => {
    mocks.first = { ...loaded, fetchStatus: 'paused' };
    expect(await ask()).toMatchObject({ failed: false, offline: false, count: 12 });
  });

  it('says nothing about the connection when the server refused a later read', async () => {
    mocks.first = { ...loaded, isError: true, fetchStatus: 'idle' };
    expect(await ask()).toMatchObject({ failed: false, offline: false, count: 12 });
  });
});
