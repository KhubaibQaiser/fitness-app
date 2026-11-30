import { ServerInsertedHTMLContext } from 'next/navigation';
import { Fragment, type ReactNode } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { COMPILED_BRAND } from '@gymos/ui/tenant-brand';
import { NextTamaguiProvider } from './next-tamagui-provider';

/**
 * F1r, web: the tenant's brand reaches the server-rendered HTML, read by the server half and sent once by the
 * client half's flush through `useServerInsertedHTML`. A read that fails, times out or carries an invalid brand
 * renders the built-in brand and logs the cause on one line (the owner's answer to F1r).
 */

vi.mock('next/headers', () => ({ cookies: () => Promise.resolve({ get: () => undefined }) }));
// The web build aliases react-native to react-native-web (next.config.mjs); so does this test.
vi.mock('react-native', () => vi.importActual('react-native-web'));
// The barrel's components pull in native-only packages a node test can't load; the provider uses only these two.
vi.mock('@gymos/ui', async () => ({
  createThemeStyleFlush: (await import('@gymos/ui/theme-style-flush')).createThemeStyleFlush,
  tamaguiConfig: (await import('@gymos/ui/tamagui-config')).config,
}));

const config = (primary: string) =>
  Response.json({ appName: 'GymOS', colors: { primary, accent: '#000000' } });

/** One server render: the HTML Next would insert in the head, and the body. */
const serverRender = async (respond: (url: string, init: RequestInit) => Promise<Response>) => {
  const fetchSpy = vi.fn(respond);
  vi.stubGlobal('fetch', fetchSpy);
  const inserted: (() => ReactNode)[] = [];
  const tree = await NextTamaguiProvider({ children: <p>page</p> });
  const body = renderToString(
    <ServerInsertedHTMLContext.Provider value={(callback) => inserted.push(callback)}>
      {tree}
    </ServerInsertedHTMLContext.Provider>,
  );
  // Next calls the callbacks on every flush; three flushes here.
  const flushes = [1, 2, 3].map(() =>
    renderToString(
      <>
        {inserted.map((cb, i) => (
          <Fragment key={i}>{cb()}</Fragment>
        ))}
      </>,
    ),
  );
  return { body, flushes, fetchSpy };
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('NextTamaguiProvider (the server render)', () => {
  it.each(['#16A34A', '#FACC15'])(
    'puts tenant %s in the first flush, once, with the theme CSS',
    async (hex) => {
      const { body, flushes, fetchSpy } = await serverRender(() => Promise.resolve(config(hex)));
      expect(body).toContain('page');
      const [first = '', ...rest] = flushes;
      expect(first.match(/id="gymos-tenant-brand"/g)).toHaveLength(1);
      expect(first.match(/id="tamagui-css"/g)).toHaveLength(1);
      expect(first).toContain(`--actionBg:${hex} !important`);
      for (const later of rest) {
        expect(later).not.toContain('gymos-tenant-brand');
        expect(later).not.toContain('tamagui-css');
      }
      // Bounded and cached (F1r review 1, B1 and N2).
      const [url, init] = fetchSpy.mock.calls[0] ?? [];
      expect(url).toMatch(/\/v1\/config\/public$/);
      expect(init?.signal).toBeInstanceOf(AbortSignal);
      expect(init).toMatchObject({ next: { revalidate: 300 } });
      expect(init).not.toHaveProperty('cache');
    },
  );

  it.each([
    ['a failed read', () => Promise.reject(new TypeError('fetch failed')), 'fetch failed'],
    ['an HTTP error', () => Promise.resolve(new Response('', { status: 503 })), 'HTTP 503'],
    [
      'a failed validation',
      () => Promise.resolve(config('red')),
      'Public config: invalid tenant brand at colors.primary',
    ],
  ])('renders the built-in brand on %s, and logs it once', async (_, respond, cause) => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { flushes } = await serverRender(respond);
    expect(flushes[0]).toContain(`--actionBg:${COMPILED_BRAND} !important`);
    expect(error).toHaveBeenCalledTimes(1);
    expect(error.mock.calls[0]?.[0]).toMatch(
      new RegExp(
        `^Tenant brand \\(web server render\\): GET http://\\S+/v1/config/public failed: ${cause}.*; using the built-in brand ${COMPILED_BRAND}$`,
      ),
    );
  });

  it('renders the built-in brand when the API gives no answer in 2 s, and aborts the request', async () => {
    vi.useFakeTimers();
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    let aborted: AbortSignal | undefined;
    const pending = serverRender(
      (_, init) =>
        new Promise((__, reject) => {
          aborted = init.signal ?? undefined;
          init.signal?.addEventListener('abort', () => reject(new Error('aborted')));
        }),
    );
    await vi.advanceTimersByTimeAsync(2000);
    const { flushes } = await pending;
    expect(aborted?.aborted).toBe(true);
    expect(flushes[0]).toContain(`--actionBg:${COMPILED_BRAND} !important`);
    expect(error.mock.calls).toEqual([
      [expect.stringMatching(/failed: no answer within 2000 ms; using the built-in brand/)],
    ]);
  });
});
