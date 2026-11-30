import { Children, isValidElement, type ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { config } from '../tamagui.config';
import { BRAND_KEYS, brandThemeKeys, deriveBrandTheme } from '../tokens/brand-theme';
import { themes as floodlight } from '../tokens/floodlight.generated';
import { legacyAliases, withLegacyAliases } from '../tokens/legacy-aliases';
import {
  BRAND_READ_TIMEOUT_MS,
  brandServerFetch,
  COMPILED_BRAND,
  parseTenantBrand,
  PUBLIC_CONFIG_MAX_AGE_S,
  readTenantBrand,
  tenantBrandCss,
  tenantBrandFrom,
  tenantThemeKeys,
} from './tenant-brand';
import { createThemeStyleFlush } from './theme-style-flush';

const MODES = ['light', 'dark'] as const;
const GREEN = '#16A34A';
const SUNFLOWER = '#FACC15';
const payload = (primary: unknown) => ({
  appName: 'GymOS',
  colors: { primary, accent: '#000000' },
});

/** The declarations of one rule in the tenant CSS, as a map. */
const rule = (css: string, selector: '.t_light' | '.t_dark') => {
  const body = css.split(`${selector}{`)[1]?.split('}')[0] ?? '';
  return Object.fromEntries(
    body
      .split(';')
      .filter(Boolean)
      .map((d) => {
        const [key = '', value = ''] = d.split(':');
        return [key.replace(/^--/, ''), value.replace(' !important', '')];
      }),
  );
};

afterEach(() => vi.restoreAllMocks());

describe('parseTenantBrand (the client boundary)', () => {
  it('derives the brand from colors.primary', () => {
    expect(parseTenantBrand(payload('#16a34a')).brand).toBe(GREEN);
  });

  it.each([null, 'x', {}, { colors: {} }, payload(7), payload('#FFF'), payload('red')])(
    'throws with context on %j',
    (bad) => {
      expect(() => parseTenantBrand(bad)).toThrow(
        'Public config: invalid tenant brand at colors.primary',
      );
    },
  );
});

describe('readTenantBrand and tenantBrandFrom (the built-in brand, cause logged)', () => {
  const where = { operation: 'web server render', host: 'http://api.test' };
  const ok = (data: unknown) => () => Promise.resolve({ ok: true as const, data });
  /** The brand a read gives, and the one line it logged, if any. */
  const brandOf = async (get: Parameters<typeof readTenantBrand>[0], fallback?: string) => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const brand = tenantBrandFrom(await readTenantBrand(get), where, fallback).brand;
    return { brand, logged: error.mock.calls };
  };

  it('uses a valid tenant brand, keeps its payload and logs nothing', async () => {
    expect(await readTenantBrand(ok(payload(GREEN)))).toMatchObject({
      payload: payload(GREEN),
      brand: { brand: GREEN },
    });
    expect(await brandOf(ok(payload(GREEN)))).toEqual({ brand: GREEN, logged: [] });
  });

  it.each([
    ['an HTTP error', () => Promise.resolve({ ok: false as const, status: 503 }), 'HTTP 503'],
    [
      'a failed read',
      () => Promise.reject(new TypeError('fetch failed', { cause: new Error('ECONNREFUSED') })),
      'fetch failed: ECONNREFUSED',
    ],
    [
      'a failed validation',
      ok(payload('red')),
      'Public config: invalid tenant brand at colors.primary: Invalid tenant brand colour "red": expected #RRGGBB',
    ],
  ])(
    'logs %s on one line, with the host and cause, and uses the built-in brand',
    async (_, get, cause) => {
      expect(await brandOf(get)).toEqual({
        brand: COMPILED_BRAND,
        logged: [
          [
            `Tenant brand (web server render): GET http://api.test/v1/config/public failed: ${cause}; using the built-in brand ${COMPILED_BRAND}`,
          ],
        ],
      });
    },
  );

  describe('a read with no answer', () => {
    afterEach(() => vi.useRealTimers());

    it('gives up after 2 s, aborts the request, logs the timeout and uses the built-in brand', async () => {
      vi.useFakeTimers();
      let signal: AbortSignal | undefined;
      const pending = brandOf((s) => {
        signal = s;
        return new Promise(() => undefined);
      });
      await vi.advanceTimersByTimeAsync(BRAND_READ_TIMEOUT_MS - 1);
      expect(signal?.aborted).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      expect(signal?.aborted).toBe(true);
      expect(await pending).toEqual({
        brand: COMPILED_BRAND,
        logged: [
          [
            `Tenant brand (web server render): GET http://api.test/v1/config/public failed: no answer within 2000 ms; using the built-in brand ${COMPILED_BRAND}`,
          ],
        ],
      });
    });

    it('hands back the late answer, so a phone can keep it for the next launch', async () => {
      vi.useFakeTimers();
      let answer: (value: { ok: true; data: unknown }) => void = () => undefined;
      const pending = readTenantBrand<unknown>(() => new Promise((resolve) => (answer = resolve)));
      await vi.advanceTimersByTimeAsync(BRAND_READ_TIMEOUT_MS);
      const read = await pending;
      expect(read).toMatchObject({ error: new Error('no answer within 2000 ms') });
      answer({ ok: true, data: payload(GREEN) });
      expect('late' in read && (await read.late)).toMatchObject({ brand: { brand: GREEN } });
    });
  });

  it('falls back to the brand it is given, and says so', async () => {
    // Never the built-in brand (F1c makes that Sunflower), so the line always says "last good".
    expect(GREEN).not.toBe(COMPILED_BRAND);
    const { brand, logged } = await brandOf(() => Promise.reject(new Error('Network')), GREEN);
    expect(brand).toBe(GREEN);
    expect(logged[0]?.[0]).toMatch(/failed: Network; using the last good brand #16A34A$/);
  });
});

describe('brandServerFetch (web: bounded, and cached for the API max-age)', () => {
  it("passes the read's signal and Next's 300 s revalidate, and drops serverApiGet's no-store", async () => {
    const fetchImpl = vi.fn<Parameters<typeof brandServerFetch>[0]>(() =>
      Promise.resolve(new Response('{}')),
    );
    const signal = new AbortController().signal;
    await brandServerFetch(fetchImpl, signal)('http://api.test/v1/config/public', {
      headers: { 'x-client-platform': 'web' },
      cache: 'no-store',
    } as { headers: Record<string, string> });
    expect(PUBLIC_CONFIG_MAX_AGE_S).toBe(300);
    const [url, init] = fetchImpl.mock.calls[0] ?? [];
    expect(url).toBe('http://api.test/v1/config/public');
    expect(Object.keys(init ?? {}).sort()).toEqual(['headers', 'next', 'signal']);
    expect(init?.signal).toBe(signal);
    expect(init?.next).toEqual({ revalidate: 300 });
    expect(Object.fromEntries(init?.headers ?? [])).toEqual({ 'x-client-platform': 'web' });
  });
});

describe('the runtime brand keys (guardrails)', () => {
  const brandKeys: readonly string[] = BRAND_KEYS;
  const aliasesOfBrand = Object.entries(legacyAliases)
    .filter(([, key]) => brandKeys.includes(key))
    .map(([name]) => name);

  it.each(MODES)('sets only the brand slot and its legacy names in %s', (mode) => {
    const keys = Object.keys(tenantThemeKeys(deriveBrandTheme(GREEN), mode));
    expect(keys.sort()).toEqual([...brandKeys, ...aliasesOfBrand].sort());
    const reserved = Object.keys(floodlight[mode]).filter(
      (k) => !brandKeys.includes(k) && /^(bg|fg|border|status|accent|viz|glass|scrim)/.test(k),
    );
    expect(reserved.length).toBeGreaterThan(30);
    for (const k of reserved) expect(keys).not.toContain(k);
  });

  // Drift guard: every theme key a brand change moves is one the runtime update sets.
  it.each(MODES)('covers every key the brand moves in the composed %s theme', (mode) => {
    const full = (hex: string) =>
      withLegacyAliases({ ...floodlight[mode], ...brandThemeKeys(deriveBrandTheme(hex), mode) });
    const [a, b] = [full(GREEN), full('#0F766E')];
    const moved = Object.keys(a).filter((k) => Reflect.get(a, k) !== Reflect.get(b, k));
    const runtime = tenantThemeKeys(deriveBrandTheme(GREEN), mode);
    expect(moved.length).toBeGreaterThan(5);
    for (const k of moved) expect(runtime[k], k).toBe(Reflect.get(a, k));
  });

  it('never reads anything but colors.primary from the payload', () => {
    const css = tenantBrandCss(
      parseTenantBrand({
        ...payload(GREEN),
        bgCanvas: '#FF0000',
        colors: { primary: GREEN, bgCanvas: '#FF0000', statusDangerSolid: '#FF0000' },
      }),
    );
    expect(css).not.toContain('#FF0000');
    expect(css).not.toMatch(/--(bg|fg|border|status|viz|glass|scrim)[A-Z]/);
  });
});

describe('tenantBrandCss (web: two tenants recolour without a rebuild)', () => {
  it.each([GREEN, SUNFLOWER])('carries %s in every brand key, in both modes', (hex) => {
    const brand = deriveBrandTheme(hex);
    const css = tenantBrandCss(brand);
    for (const [mode, selector] of [
      ['light', '.t_light'],
      ['dark', '.t_dark'],
    ] as const)
      expect(rule(css, selector)).toEqual(tenantThemeKeys(brand, mode));
    expect(rule(css, '.t_light').actionBg).toBe(hex);
    expect(rule(css, '.t_light').primary).toBe(hex);
    // The root rules cover a page whose root has no theme class yet.
    expect(css).toContain('@media (prefers-color-scheme: dark){:root{');
  });

  it('differs between tenants, and from the compiled brand', () => {
    const [green, sunflower] = [GREEN, SUNFLOWER].map((h) => tenantBrandCss(deriveBrandTheme(h)));
    expect(green).not.toBe(sunflower);
    expect(rule(green ?? '', '.t_dark').actionText).not.toBe(
      rule(sunflower ?? '', '.t_dark').actionText,
    );
    expect(COMPILED_BRAND).not.toBe(GREEN);
  });
});

describe('createThemeStyleFlush (web SSR)', () => {
  const styles = (node: ReactNode) =>
    isValidElement<{ children: ReactNode }>(node)
      ? Children.toArray(node.props.children).flatMap((child) =>
          isValidElement<{ id: string; dangerouslySetInnerHTML: { __html: string } }>(child)
            ? [{ id: child.props.id, html: child.props.dangerouslySetInnerHTML.__html }]
            : [],
        )
      : [];

  it('inserts the theme CSS and the tenant brand once across many flushes', () => {
    const flush = createThemeStyleFlush(GREEN);
    const flushes = Array.from({ length: 5 }, () => styles(flush()));
    expect(flushes[0]?.map((s) => s.id)).toEqual(['tamagui-css', 'gymos-tenant-brand']);
    expect(flushes[0]?.[0]?.html).toBe(config.getCSS());
    expect(flushes[0]?.[1]?.html).toBe(tenantBrandCss(deriveBrandTheme(GREEN)));
    expect(flushes.slice(1)).toEqual([[], [], [], []]);
  });

  it('starts again for the next request', () => {
    expect(styles(createThemeStyleFlush(GREEN)())).toHaveLength(2);
    expect(styles(createThemeStyleFlush(SUNFLOWER)())[1]?.html).toContain(
      `--actionBg:${SUNFLOWER}`,
    );
  });
});
