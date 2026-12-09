import { QueryClient } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { configureApiClient, type RosterPage, type RosterRow } from '@gymos/contracts';
import { qk } from '../../api';
import {
  CLIENTS_PAGE_ROWS,
  clientsPageOptions,
  clientsPagesFor,
  clientsRowAt,
  clientsShownCount,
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
  });
});
