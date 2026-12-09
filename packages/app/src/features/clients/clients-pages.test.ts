import { QueryClient } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { configureApiClient, type RosterPage, type RosterRow } from '@gymos/contracts';
import { qk } from '../../api';
import {
  CLIENTS_PAGE_ROWS,
  clientsFailedAt,
  clientsLaterPages,
  clientsPageOptions,
  clientsPagesFor,
  clientsRowAt,
  clientsShownCount,
  clientsUnique,
} from './clients-pages';

const rows = (from: number, count: number): RosterRow[] =>
  Array.from({ length: count }, (_, i) => ({
    id: `c${from + i}`,
    name: `Demo client ${from + i}`,
    goalPreset: null,
    status: null,
    lastCheckInOn: null,
    lastAdherence: null,
    nextDueOn: null,
    weightKg: null,
    weightChangeKg: null,
    plan: null,
  }));

describe('clientsPagesFor', () => {
  it('names the pages that hold the drawn rows', () => {
    expect(clientsPagesFor({ start: 0, end: 20 }, 300)).toEqual([0]);
    expect(clientsPagesFor({ start: 45, end: 62 }, 300)).toEqual([0, 1]);
    expect(clientsPagesFor({ start: 240, end: 262 }, 300)).toEqual([0, 4, 5]);
  });

  it('always asks for the first page, which carries the counts, even for an empty window', () => {
    expect(clientsPagesFor({ start: 0, end: 0 }, 0)).toEqual([0]);
    expect(clientsPagesFor({ start: 100, end: 120 }, 300)).toEqual([0, 2]);
  });

  it('never asks for a page past the count', () => {
    expect(clientsPagesFor({ start: 90, end: 120 }, 100)).toEqual([0, 1]);
  });
});

describe('clientsShownCount', () => {
  const counts = { all: 12, attention: 5, new: 1, onTrack: 6 };
  it("is the asked chip's count once its answer is on screen", () => {
    expect(clientsShownCount(counts, 'onTrack', 'all', false)).toBe(6);
  });
  it("stays the last chip's count while the new answer is on its way, so the rows on screen all stay (7.3)", () => {
    expect(clientsShownCount(counts, 'onTrack', 'all', true)).toBe(12);
  });
  it('is 0 before any answer', () => {
    expect(clientsShownCount(null, 'all', 'all', false)).toBe(0);
  });
});

describe('clientsRowAt', () => {
  const pages = new Map([
    [0, rows(0, CLIENTS_PAGE_ROWS)],
    [4, rows(200, 30)],
  ]);

  it('finds a row in its page', () => {
    expect(clientsRowAt(pages, 0)?.id).toBe('c0');
    expect(clientsRowAt(pages, 49)?.id).toBe('c49');
    expect(clientsRowAt(pages, 229)?.id).toBe('c229');
  });

  it('is null for a row whose page has not arrived: a waiting row', () => {
    expect(clientsRowAt(pages, 50)).toBeNull();
    expect(clientsRowAt(pages, 230)).toBeNull();
  });
});

describe('clientsPageOptions', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('asks the roster for the page by its first position, and keys each page apart under the roster', async () => {
    const page: RosterPage = {
      scope: 'mine',
      items: rows(100, 50),
      nextCursor: null,
      counts: { all: 150, attention: 0, redFlag: 0, overdue: 0, new: 0, onTrack: 150 },
    };
    const fetchMock = vi.fn(() => Promise.resolve(new Response(JSON.stringify(page))));
    vi.stubGlobal('fetch', fetchMock);
    configureApiClient({ baseUrl: '', getAccessToken: () => null });

    const query = { q: 'demo', sort: 'name', status: 'onTrack' } as const;
    const data = await new QueryClient().query(clientsPageOptions(query, 2));

    expect(fetchMock).toHaveBeenCalledWith(
      '/v1/roster?q=demo&sort=name&status=onTrack&position=100',
      expect.anything(),
    );
    expect(data.items[0]?.id).toBe('c100');
    const key = clientsPageOptions(query, 2).queryKey;
    expect(key[0]).toBe(qk.rosterAll[0]);
    expect(key).not.toEqual(clientsPageOptions(query, 3).queryKey);
    // The key says what was read: the query, then the place. It is not the infinite list's key.
    expect(key).toEqual(qk.rosterPage(query, 100));
    expect(key).not.toEqual(qk.roster(query));
  });
});

describe('clientsLaterPages (7.3)', () => {
  it('asks for the pages under the window past the first', () => {
    expect(clientsLaterPages([3, 4], 300, false)).toEqual([3, 4]);
  });
  it('holds every later read until the first page of a new search, chip or order has landed', () => {
    expect(clientsLaterPages([3, 4], 300, true)).toEqual([]);
  });
  it('never asks for a place beyond the new count (the window still rests on the old list)', () => {
    expect(clientsLaterPages([3, 4], 12, false)).toEqual([]);
    expect(clientsLaterPages([1, 2, 3], 101, false)).toEqual([1, 2]);
    expect(clientsLaterPages([1], 50, false)).toEqual([]);
  });
});

describe('clientsUnique', () => {
  it('leaves pages with no repeated client as they are', () => {
    const pages = new Map([
      [0, rows(0, 50)],
      [1, rows(50, 50)],
    ]);
    const { pages: out, repeated } = clientsUnique(pages);
    expect(repeated).toBe(false);
    expect(clientsRowAt(out, 50)?.id).toBe('c50');
  });
  it('draws a client once when the list moved between two reads: the later place waits', () => {
    const pages = new Map([
      [1, rows(49, 50)],
      [0, rows(0, 50)],
    ]);
    const { pages: out, repeated } = clientsUnique(pages);
    expect(repeated).toBe(true);
    expect(clientsRowAt(out, 49)?.id).toBe('c49');
    expect(clientsRowAt(out, 50)).toBeNull();
    expect(clientsRowAt(out, 51)?.id).toBe('c50');
  });
});

describe('clientsFailedAt (6, a failed next page)', () => {
  const retry = () => undefined;
  const failed = new Map([[3, retry]]);
  it("puts the message on the failed page's first row, and again every sixth row, so a jump into the middle of the page shows one", () => {
    expect(clientsFailedAt(150, failed)).toEqual({ retry, still: true });
    expect(clientsFailedAt(151, failed)).toEqual({ retry: null, still: true });
    expect(clientsFailedAt(156, failed)).toEqual({ retry, still: true });
    expect(clientsFailedAt(175, failed)).toEqual({ retry: null, still: true });
    expect(clientsFailedAt(180, failed)).toEqual({ retry, still: true });
    // Any six rows in a row of the page hold one.
    for (let start = 150; start + 6 <= 200; start += 1) {
      const held = [0, 1, 2, 3, 4, 5].filter(
        (i) => clientsFailedAt(start + i, failed).retry !== null,
      );
      expect(held).toHaveLength(1);
    }
  });
  it('leaves the rows of other pages breathing', () => {
    expect(clientsFailedAt(149, failed)).toEqual({ retry: null, still: false });
    expect(clientsFailedAt(200, failed)).toEqual({ retry: null, still: false });
  });
});
