import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { RosterRow } from '@gymos/contracts';
import { render, resetRuntime } from '../../glass-deck/fake-react-test-runtime';

type Answer = {
  data?: { items: RosterRow[]; counts: Record<string, number> };
  isError?: boolean;
  isFetching?: boolean;
  isPlaceholderData?: boolean;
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
  };
});

vi.mock('react', async () => (await import('../../glass-deck/fake-react-test-runtime')).fakeReact);
vi.mock('@gymos/platform', () => ({ useDebouncedValue: <T>(value: T) => mocks.rested ?? value }));
vi.mock('@tanstack/react-query', () => ({
  keepPreviousData: 'keep',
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

const rows = (from: number, count: number): RosterRow[] =>
  Array.from({ length: count }, (_, i) => ({ id: `c${from + i}` }) as RosterRow);
const counts = (all: number) => ({ all, attention: 5, new: 1, onTrack: 6 });

beforeEach(() => {
  resetRuntime();
  mocks.first = {};
  mocks.later = new Map();
  mocks.asked = [];
  mocks.rested = null;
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
