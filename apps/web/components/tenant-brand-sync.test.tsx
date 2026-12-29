// @vitest-environment jsdom
import assert from 'node:assert/strict';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  parseTenantBrand,
  storedTenantBrand,
  TENANT_BRAND_STORAGE_KEY,
  TENANT_BRAND_STYLE_ID,
  tenantBrandCssFromKeys,
} from '@gymos/ui/tenant-brand';
import { BRAND_KEYS } from '../../../packages/ui/src/tokens/brand-theme';
import { legacyAliases } from '../../../packages/ui/src/tokens/legacy-aliases';
import { TenantBrandSync } from './tenant-brand-sync';

/**
 * ADR-0028 W4b: the app reads `/v1/config/public` after load, puts the brand on the page and keeps its colour
 * keys for the next load's head script (O360). A failed read changes nothing (O131): it never writes the
 * default brand, and the brand on the page stays.
 */

const route = vi.hoisted(() => ({ pathname: '/' }));
vi.mock('next/navigation', () => ({ usePathname: () => route.pathname }));
const read = vi.hoisted(() => ({ fn: (): Promise<unknown> => Promise.resolve({}) }));
vi.mock('@gymos/app/api', () => ({
  publicConfigQueryOptions: () => ({
    queryKey: ['config'],
    queryFn: () => read.fn(),
    staleTime: 300_000,
  }),
}));

const GREEN = '#16A34A';
const TEAL = '#0F766E';
const payload = (primary: string) => ({
  appName: 'GymOS',
  terminology: { client: 'Client' },
  colors: { primary, accent: '#000000', bgCanvas: '#FF0000' },
});
const keysOf = (hex: string) => storedTenantBrand(parseTenantBrand({ colors: { primary: hex } }));
const root = () => document.documentElement;
const style = () => document.getElementById(TENANT_BRAND_STYLE_ID);
const isJsonObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** What the head script leaves on the page for a stored brand (theme-mode-brand.test.ts proves the script). */
const headScriptStored = (hex: string) => {
  const keys = keysOf(hex);
  localStorage.setItem(TENANT_BRAND_STORAGE_KEY, JSON.stringify(keys));
  const el = document.createElement('style');
  el.id = TENANT_BRAND_STYLE_ID;
  el.textContent = tenantBrandCssFromKeys(keys);
  document.head.append(el);
  root().setAttribute('data-tenant-brand', '');
};

let mounted: Root | undefined;
const mount = async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const host = document.createElement('div');
  document.body.append(host);
  mounted = createRoot(host);
  const r = mounted;
  // Render, then let the read settle and the effects after it run. createElement, not JSX: JSX here compiles to
  // React.createElement, and nothing in this test loads that global.
  for (const step of [
    () => r.render(createElement(QueryClientProvider, { client }, createElement(TenantBrandSync))),
    () => undefined,
  ])
    await act(async () => {
      step();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
};

beforeAll(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
});

afterAll(() => vi.unstubAllGlobals());

afterEach(() => {
  act(() => mounted?.unmount());
  mounted = undefined;
  localStorage.clear();
  style()?.remove();
  root().removeAttribute('data-tenant-brand');
  root().removeAttribute('data-brand-pending');
  root().removeAttribute('data-brand-capped');
  route.pathname = '/';
  vi.restoreAllMocks();
});

describe('TenantBrandSync (the read after load)', () => {
  it('stores only the brand colour keys, and puts the brand on the page', async () => {
    root().setAttribute('data-brand-pending', '');
    read.fn = () => Promise.resolve(payload(GREEN));
    await mount();
    const stored: unknown = JSON.parse(localStorage.getItem(TENANT_BRAND_STORAGE_KEY) ?? 'null');
    expect(stored).toEqual(keysOf(GREEN));
    const canonical = new Set<string>(BRAND_KEYS);
    const allowed = new Set([
      ...canonical,
      ...Object.entries(legacyAliases)
        .filter(([, key]) => canonical.has(key))
        .map(([name]) => name),
    ]);
    assert.ok(isJsonObject(stored));
    expect(Object.keys(stored).sort()).toEqual(['dark', 'light']);
    for (const mode of ['light', 'dark'] as const) {
      const keys = stored[mode];
      assert.ok(isJsonObject(keys));
      for (const [key, value] of Object.entries(keys)) {
        expect(allowed.has(key), key).toBe(true);
        expect(value).toMatch(/^#[0-9A-F]{6}$/);
      }
    }
    expect(localStorage.length).toBe(1);
    expect(JSON.stringify(stored)).not.toContain('#FF0000');
    expect(style()?.textContent).toBe(tenantBrandCssFromKeys(keysOf(GREEN)));
    expect(root().hasAttribute('data-tenant-brand')).toBe(true);
    expect(root().hasAttribute('data-brand-pending')).toBe(false);
  });

  it('replaces a changed brand on the page and in storage', async () => {
    headScriptStored(GREEN);
    read.fn = () => Promise.resolve(payload(TEAL));
    await mount();
    expect(localStorage.getItem(TENANT_BRAND_STORAGE_KEY)).toBe(JSON.stringify(keysOf(TEAL)));
    expect(style()?.textContent).toBe(tenantBrandCssFromKeys(keysOf(TEAL)));
    expect(document.querySelectorAll(`#${TENANT_BRAND_STYLE_ID}`)).toHaveLength(1);
  });

  it.each([
    ['a failed read', () => Promise.reject(new TypeError('fetch failed')), 'fetch failed'],
    [
      'an invalid brand',
      () => Promise.resolve(payload('red')),
      'Public config: invalid tenant brand at colors.primary',
    ],
  ])('keeps the last brand on %s, and logs why', async (_, fail, cause) => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    headScriptStored(GREEN);
    const before = localStorage.getItem(TENANT_BRAND_STORAGE_KEY);
    read.fn = fail;
    await mount();
    expect(localStorage.getItem(TENANT_BRAND_STORAGE_KEY)).toBe(before);
    expect(style()?.textContent).toBe(tenantBrandCssFromKeys(keysOf(GREEN)));
    expect(root().hasAttribute('data-tenant-brand')).toBe(true);
    expect(error).toHaveBeenCalledTimes(1);
    expect(error.mock.calls[0]?.[0]).toMatch(
      new RegExp(
        `^Tenant brand \\(web\\): GET /v1/config/public failed: ${cause}.*; keeping the brand on the page$`,
      ),
    );
  });

  it('never writes the default brand when a read fails with nothing stored, and lifts the splash', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    root().setAttribute('data-brand-pending', '');
    read.fn = () => Promise.reject(new TypeError('fetch failed'));
    await mount();
    expect(localStorage.length).toBe(0);
    expect(style()).toBeNull();
    expect(root().hasAttribute('data-brand-pending')).toBe(false);
    expect(error.mock.calls[0]?.[0]).toMatch(
      /failed: fetch failed; no brand stored yet, showing the GymOS default$/,
    );
  });

  it('shows the GymOS default on the public pages, and keeps the stored brand there (O361)', async () => {
    headScriptStored(GREEN);
    route.pathname = '/login';
    read.fn = () => Promise.resolve(payload(GREEN));
    await mount();
    expect(root().hasAttribute('data-tenant-brand')).toBe(false);
    expect(root().hasAttribute('data-brand-pending')).toBe(false);
    expect(localStorage.getItem(TENANT_BRAND_STORAGE_KEY)).toBe(JSON.stringify(keysOf(GREEN)));
  });

  it('holds the splash on an app route while the read is out', async () => {
    read.fn = () => new Promise(() => undefined);
    await mount();
    expect(root().hasAttribute('data-brand-pending')).toBe(true);
    expect(root().hasAttribute('data-tenant-brand')).toBe(false);
  });

  it("never brings the splash back once the head script's cap has lifted it", async () => {
    root().setAttribute('data-brand-capped', '');
    read.fn = () => new Promise(() => undefined);
    await mount();
    expect(root().hasAttribute('data-brand-pending')).toBe(false);
    expect(localStorage.length).toBe(0);
  });
});
