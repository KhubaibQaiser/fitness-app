import { QueryClient } from '@tanstack/react-query';
import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import { configureApiClient, type RosterPage } from '@gymos/contracts';
import { qk, rosterQueryOptions } from './index';

const page = (names: string[], nextCursor: string | null): RosterPage => ({
  items: names.map((name) => ({
    id: name,
    name,
    goalPreset: null,
    status: null,
    lastCheckInOn: null,
    lastAdherence: null,
    nextDueOn: null,
    weightKg: null,
    weightChangeKg: null,
    plan: null,
  })),
  nextCursor,
  scope: 'mine',
  counts: { all: names.length, attention: 0, redFlag: 0, overdue: 0, new: 0, onTrack: 0 },
});

describe('rosterQueryOptions', () => {
  it('does not take a position: page 2 adds a cursor, and the server rejects both', () => {
    type InfiniteQuery = NonNullable<Parameters<typeof rosterQueryOptions>[0]>;
    type InfiniteKey = Parameters<typeof qk.roster>[0];
    expectTypeOf<'position'>().not.toExtend<keyof InfiniteQuery>();
    expectTypeOf<'position'>().not.toExtend<keyof InfiniteKey>();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('follows nextCursor page by page and stops at the last page', async () => {
    const pages: Record<string, RosterPage> = {
      first: page(['Ali', 'Bina'], 'c1'),
      c1: page(['Dua'], null),
    };
    const urls: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        urls.push(url);
        const cursor = new URL(url, 'http://local').searchParams.get('cursor') ?? 'first';
        return Promise.resolve(new Response(JSON.stringify(pages[cursor]), { status: 200 }));
      }),
    );
    configureApiClient({ baseUrl: '', getAccessToken: () => null });

    const query = { q: 'a b', sort: 'weight', dir: 'desc' } as const;
    const data = await new QueryClient().infiniteQuery({
      ...rosterQueryOptions(query),
      pages: 5,
    });

    expect(urls).toEqual([
      '/v1/roster?q=a+b&sort=weight&dir=desc',
      '/v1/roster?q=a+b&sort=weight&dir=desc&cursor=c1',
    ]);
    expect(data.pageParams).toEqual([null, 'c1']);
    expect(data.pages.flatMap((p) => p.items.map((r) => r.name))).toEqual(['Ali', 'Bina', 'Dua']);
    expect(rosterQueryOptions(query).queryKey).toEqual(qk.roster(query));
  });

  it('sends the scope and the status filter, and keys each scope apart', async () => {
    const fetchMock = vi.fn(() => Promise.resolve(new Response(JSON.stringify(page([], null)))));
    vi.stubGlobal('fetch', fetchMock);
    configureApiClient({ baseUrl: '', getAccessToken: () => null });

    await new QueryClient().infiniteQuery(rosterQueryOptions({ scope: 'all', status: 'overdue' }));

    expect(fetchMock).toHaveBeenCalledWith(
      '/v1/roster?scope=all&status=overdue',
      expect.anything(),
    );
    // Mine and All coaches never share cached pages; both sit under the roster prefix.
    const mine = rosterQueryOptions({ scope: 'mine' }).queryKey;
    const all = rosterQueryOptions({ scope: 'all' }).queryKey;
    expect(mine).not.toEqual(all);
    expect([mine[0], all[0]]).toEqual([...qk.rosterAll, ...qk.rosterAll]);
  });

  it('asks for /v1/roster with no query string by default', async () => {
    const fetchMock = vi.fn(() => Promise.resolve(new Response(JSON.stringify(page([], null)))));
    vi.stubGlobal('fetch', fetchMock);
    configureApiClient({ baseUrl: '', getAccessToken: () => null });

    await new QueryClient().infiniteQuery(rosterQueryOptions());

    expect(fetchMock).toHaveBeenCalledWith('/v1/roster', expect.anything());
  });
});
